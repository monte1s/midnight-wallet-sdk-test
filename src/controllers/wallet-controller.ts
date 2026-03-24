import type { Request, Response } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { walletService } from "../services/wallet-service.js";

const transferSchema = z.object({
  ttlMinutes: z.number().int().positive().optional(),
  requiresUnshieldedSignature: z.boolean().optional(),
  items: z.array(
    z.object({
      kind: z.enum(["unshielded", "shielded"]),
      outputs: z.array(
        z.object({
          amount: z.string().min(1),
          receiverAddress: z.string().min(1),
          tokenType: z.string().min(1)
        })
      )
    })
  )
});

const indexSchema = z.object({
  coinIndexes: z.array(z.number().int().nonnegative())
});

const redesignateSchema = indexSchema.extend({
  receiverDustAddress: z.string().min(1)
});

const initSwapSchema = z.object({
  offeredToken: z.string().min(1),
  offeredAmount: z.string().min(1),
  requestedToken: z.string().min(1),
  requestedAmount: z.string().min(1),
  requesterShieldedAddress: z.string().min(1),
  ttlMinutes: z.number().int().positive().optional()
});

export async function health(_: Request, res: Response) {
  res.json({ ok: true, service: "midnight-wallet-sdk-backend" });
}

export async function initWallet(_: Request, res: Response) {
  await walletService.initWithSeed(env.WALLET_SEED_HEX);
  res.json({ ok: true, message: "Wallet initialized and started." });
}

export async function stopWallet(_: Request, res: Response) {
  await walletService.stop();
  res.json({ ok: true, message: "Wallet stopped." });
}

export async function getState(_: Request, res: Response) {
  const state = await walletService.getSyncedState();
  res.json({
    ok: true,
    isSynced: state.isSynced,
    balances: {
      shielded: state.shielded.balances,
      unshielded: state.unshielded.balances,
      dust: state.dust.totalCoins
    },
    coins: {
      shieldedAvailable: state.shielded.availableCoins.length,
      unshieldedAvailable: state.unshielded.availableCoins.length
    }
  });
}

export async function getAddresses(_: Request, res: Response) {
  const addresses = await walletService.getAddresses();
  res.json({ ok: true, addresses });
}

export async function encodeAddresses(_: Request, res: Response) {
  const encoded = await walletService.encodeAddressesFromKeys();
  res.json({ ok: true, encoded });
}

export async function decodeAddress(req: Request, res: Response) {
  const bech32m = z.string().parse(req.query.address);
  const decoded = walletService.decodeAddress(bech32m);
  res.json({ ok: true, decoded });
}

export async function transfer(req: Request, res: Response) {
  const payload = transferSchema.parse(req.body);
  const result = await walletService.transfer(payload);
  res.json({ ok: true, transaction: result });
}

export async function registerDust(req: Request, res: Response) {
  const payload = indexSchema.parse(req.body);
  const result = await walletService.registerDustGeneration(payload);
  res.json({ ok: true, transaction: result });
}

export async function deregisterDust(req: Request, res: Response) {
  const payload = indexSchema.parse(req.body);
  const result = await walletService.deregisterDustGeneration(payload);
  res.json({ ok: true, transaction: result });
}

export async function redesignateDust(req: Request, res: Response) {
  const payload = redesignateSchema.parse(req.body);
  const result = await walletService.redesignateDustGeneration(payload);
  res.json({ ok: true, transaction: result });
}

export async function initSwap(req: Request, res: Response) {
  const payload = initSwapSchema.parse(req.body);
  const finalizedTx = await walletService.initAndFinalizeSwap(payload);
  res.json({ ok: true, finalizedTx });
}
