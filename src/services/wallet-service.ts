import { Buffer } from "node:buffer";
import * as ledger from "@midnight-ntwrk/ledger-v7";
import { DustWallet } from "@midnight-ntwrk/wallet-sdk-dust-wallet";
import { WalletFacade } from "@midnight-ntwrk/wallet-sdk-facade";
import { ShieldedWallet } from "@midnight-ntwrk/wallet-sdk-shielded";
import {
  MidnightBech32m,
  UnshieldedAddress,
  ShieldedAddress,
  DustAddress
} from "@midnight-ntwrk/wallet-sdk-address-format";
import {
  createKeystore,
  PublicKey,
  UnshieldedWallet
} from "@midnight-ntwrk/wallet-sdk-unshielded-wallet";
import { buildWalletConfiguration } from "../config/wallet-config.js";
import { getNetworkId } from "../config/env.js";
import { deriveAllKeys } from "../utils/key-derivation.js";
import type {
  TransferRequest,
  RegisterDustRequest,
  DeregisterDustRequest,
  RedesignateDustRequest,
  InitSwapRequest
} from "../types/wallet-types.js";

type InitializedWallet = Awaited<ReturnType<typeof WalletFacade.init>>;

class WalletService {
  private wallet: InitializedWallet | null = null;
  private shieldedKeys: ReturnType<typeof ledger.ZswapSecretKeys.fromSeed> | null = null;
  private dustKey: ReturnType<typeof ledger.DustSecretKey.fromSeed> | null = null;
  private unshieldedKeystore: ReturnType<typeof createKeystore> | null = null;

  async initWithSeed(seedHex: string): Promise<void> {
    if (this.wallet) return;

    const seed = Buffer.from(seedHex, "hex");
    const keys = deriveAllKeys(seed);
    seed.fill(0);

    const config = buildWalletConfiguration();
    const unshieldedKeystore = createKeystore(keys.unshieldedKey, config.networkId);

    const wallet = await WalletFacade.init({
      configuration: config,
      shielded: (cfg) => ShieldedWallet(cfg).startWithSecretKeys(keys.shieldedKeys),
      unshielded: (cfg) =>
        UnshieldedWallet(cfg).startWithPublicKey(PublicKey.fromKeyStore(unshieldedKeystore)),
      dust: (cfg) =>
        DustWallet(cfg).startWithSecretKey(
          keys.dustKey,
          ledger.LedgerParameters.initialParameters().dust
        )
    });

    await wallet.start(keys.shieldedKeys, keys.dustKey);

    this.wallet = wallet;
    this.shieldedKeys = keys.shieldedKeys;
    this.dustKey = keys.dustKey;
    this.unshieldedKeystore = unshieldedKeystore;
  }

  async stop(): Promise<void> {
    if (!this.wallet) return;
    await this.wallet.stop();
    this.wallet = null;
    this.shieldedKeys = null;
    this.dustKey = null;
    this.unshieldedKeystore = null;
  }

  async getSyncedState() {
    this.assertReady();
    return this.wallet!.waitForSyncedState();
  }

  async getAddresses() {
    this.assertReady();
    const state = await this.wallet!.waitForSyncedState();
    return {
      unshielded: state.unshielded.address,
      shielded: state.shielded.address,
      dust: state.dust.address
    };
  }

  async encodeAddressesFromKeys() {
    this.assertReady();
    const state = await this.wallet!.waitForSyncedState();
    const networkId = getNetworkId();
    const parsedUnshielded = MidnightBech32m.parse(state.unshielded.address).decode(
      UnshieldedAddress,
      networkId
    );
    const parsedShielded = MidnightBech32m.parse(state.shielded.address).decode(
      ShieldedAddress,
      networkId
    );
    const parsedDust = MidnightBech32m.parse(state.dust.address).decode(DustAddress, networkId);

    return {
      unshielded: MidnightBech32m.encode(networkId, parsedUnshielded).toString(),
      shielded: MidnightBech32m.encode(networkId, parsedShielded).toString(),
      dust: MidnightBech32m.encode(networkId, parsedDust).toString()
    };
  }

  decodeAddress(bech32m: string) {
    const parsed = MidnightBech32m.parse(bech32m);
    const networkId = getNetworkId();
    try {
      const decoded = parsed.decode(UnshieldedAddress, networkId);
      return { type: "unshielded", bytesHex: Buffer.from(decoded.rawAddress).toString("hex") };
    } catch {
      // fall through
    }
    try {
      const decoded = parsed.decode(ShieldedAddress, networkId);
      return {
        type: "shielded",
        coinPublicKeyHex: Buffer.from(decoded.coinPublicKey.raw).toString("hex"),
        encryptionPublicKeyHex: Buffer.from(decoded.encryptionPublicKey.raw).toString("hex")
      };
    } catch {
      // fall through
    }
    const decoded = parsed.decode(DustAddress, networkId);
    return { type: "dust", publicKeyHex: Buffer.from(decoded.rawAddress).toString("hex") };
  }

  async transfer(request: TransferRequest) {
    this.assertReady();
    const ttl = new Date(Date.now() + (request.ttlMinutes ?? 30) * 60 * 1000);
    const txItems = request.items.map((item) => ({
      type: item.kind,
      outputs: item.outputs.map((out) => ({
        amount: BigInt(out.amount),
        receiverAddress: out.receiverAddress,
        type: out.tokenType
      }))
    }));

    const recipe = await this.wallet!.transferTransaction(
      txItems,
      {
        shieldedSecretKeys: this.shieldedKeys!,
        dustSecretKey: this.dustKey!
      },
      { ttl }
    );

    const maybeSigned = request.requiresUnshieldedSignature
      ? await this.wallet!.signRecipe(recipe, (payload) => this.unshieldedKeystore!.signData(payload))
      : recipe;

    const finalized = await this.wallet!.finalizeRecipe(maybeSigned);
    return this.wallet!.submitTransaction(finalized);
  }

  async registerDustGeneration({ coinIndexes }: RegisterDustRequest) {
    this.assertReady();
    const state = await this.wallet!.waitForSyncedState();
    const selected = this.pickCoins(state.unshielded.availableCoins, coinIndexes);

    const recipe = await this.wallet!.registerNightUtxosForDustGeneration(
      selected,
      this.unshieldedKeystore!.getPublicKey(),
      (payload) => this.unshieldedKeystore!.signData(payload)
    );

    const tx = await this.wallet!.finalizeRecipe(recipe);
    return this.wallet!.submitTransaction(tx);
  }

  async deregisterDustGeneration({ coinIndexes }: DeregisterDustRequest) {
    this.assertReady();
    const state = await this.wallet!.waitForSyncedState();
    const selected = this.pickCoins(state.unshielded.availableCoins, coinIndexes);

    const recipe = await this.wallet!.deregisterFromDustGeneration(
      selected,
      this.unshieldedKeystore!.getPublicKey(),
      (payload) => this.unshieldedKeystore!.signData(payload)
    );

    const balanced = await this.wallet!.balanceUnprovenTransaction(
      recipe.transaction,
      {
        shieldedSecretKeys: this.shieldedKeys!,
        dustSecretKey: this.dustKey!
      },
      { ttl: new Date(Date.now() + 30 * 60 * 1000), tokenKindsToBalance: ["dust"] }
    );

    const tx = await this.wallet!.finalizeRecipe(balanced);
    return this.wallet!.submitTransaction(tx);
  }

  async redesignateDustGeneration({ coinIndexes, receiverDustAddress }: RedesignateDustRequest) {
    this.assertReady();
    const state = await this.wallet!.waitForSyncedState();
    const selected = this.pickCoins(state.unshielded.availableCoins, coinIndexes);

    const recipe = await this.wallet!.registerNightUtxosForDustGeneration(
      selected,
      this.unshieldedKeystore!.getPublicKey(),
      (payload) => this.unshieldedKeystore!.signData(payload),
      receiverDustAddress
    );

    const balanced = await this.wallet!.balanceUnprovenTransaction(
      recipe.transaction,
      {
        shieldedSecretKeys: this.shieldedKeys!,
        dustSecretKey: this.dustKey!
      },
      { ttl: new Date(Date.now() + 30 * 60 * 1000), tokenKindsToBalance: ["dust"] }
    );

    const tx = await this.wallet!.finalizeRecipe(balanced);
    return this.wallet!.submitTransaction(tx);
  }

  async initAndFinalizeSwap(payload: InitSwapRequest) {
    this.assertReady();
    return this.wallet!
      .initSwap(
        { shielded: { [payload.offeredToken]: BigInt(payload.offeredAmount) } },
        [
          {
            type: "shielded",
            outputs: [
              {
                type: payload.requestedToken,
                amount: BigInt(payload.requestedAmount),
                receiverAddress: payload.requesterShieldedAddress
              }
            ]
          }
        ],
        {
          shieldedSecretKeys: this.shieldedKeys!,
          dustSecretKey: this.dustKey!
        },
        { ttl: new Date(Date.now() + (payload.ttlMinutes ?? 30) * 60 * 1000) }
      )
      .then((recipe) => this.wallet!.finalizeRecipe(recipe));
  }

  private assertReady(): void {
    if (!this.wallet || !this.shieldedKeys || !this.dustKey || !this.unshieldedKeystore) {
      throw new Error("Wallet not initialized. Call POST /wallet/init first.");
    }
  }

  private pickCoins<T>(coins: T[], indexes: number[]): T[] {
    return indexes
      .map((i) => coins[i])
      .filter((coin): coin is T => coin !== undefined);
  }
}

export const walletService = new WalletService();
