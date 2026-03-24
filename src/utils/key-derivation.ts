import { Buffer } from "node:buffer";
import * as ledger from "@midnight-ntwrk/ledger-v7";
import { HDWallet, Roles, type AccountKey, type Role } from "@midnight-ntwrk/wallet-sdk-hd";

function deriveRoleKey(accountKey: AccountKey, role: Role, addressIndex = 0): Buffer {
  const result = accountKey.selectRole(role).deriveKeyAt(addressIndex);

  if (result.type === "keyDerived") {
    return Buffer.from(result.key);
  }

  return deriveRoleKey(accountKey, role, addressIndex + 1);
}

export function deriveAllKeys(seed: Uint8Array) {
  const hd = HDWallet.fromSeed(seed);
  if (hd.type !== "seedOk") {
    throw new Error("Failed to derive wallet keys from seed");
  }

  const account = hd.hdWallet.selectAccount(0);
  const shieldedSeed = deriveRoleKey(account, Roles.Zswap);
  const dustSeed = deriveRoleKey(account, Roles.Dust);
  const unshieldedKey = deriveRoleKey(account, Roles.NightExternal);

  const shieldedKeys = ledger.ZswapSecretKeys.fromSeed(shieldedSeed);
  const dustKey = ledger.DustSecretKey.fromSeed(dustSeed);

  hd.hdWallet.clear();

  return {
    unshieldedKey,
    shieldedSeed,
    shieldedKeys,
    dustSeed,
    dustKey
  };
}
