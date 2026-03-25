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

/**
 * @swagger
 * /api/health:
 *   get:
 *     summary: Health check endpoint
 *     description: Returns the health status of the service
 *     responses:
 *       200:
 *         description: Service is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 service:
 *                   type: string
 *                   example: "midnight-wallet-sdk-backend"
 */
export async function health(_: Request, res: Response) {
  res.json({ ok: true, service: "midnight-wallet-sdk-backend" });
}

/**
 * @swagger
 * /api/wallet/init:
 *   post:
 *     summary: Initialize wallet
 *     description: Initializes and starts the wallet with the configured seed
 *     responses:
 *       200:
 *         description: Wallet initialized successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Wallet initialized and started."
 */
export async function initWallet(_: Request, res: Response) {
  await walletService.initWithSeed(env.WALLET_SEED_HEX);
  res.json({ ok: true, message: "Wallet initialized and started." });
}

/**
 * @swagger
 * /api/wallet/stop:
 *   post:
 *     summary: Stop wallet
 *     description: Stops the wallet service
 *     responses:
 *       200:
 *         description: Wallet stopped successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: "Wallet stopped."
 */
export async function stopWallet(_: Request, res: Response) {
  await walletService.stop();
  res.json({ ok: true, message: "Wallet stopped." });
}

/**
 * @swagger
 * /api/wallet/state:
 *   get:
 *     summary: Get wallet state
 *     description: Returns the current synced state of the wallet including balances and coin counts
 *     responses:
 *       200:
 *         description: Wallet state retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 isSynced:
 *                   type: boolean
 *                 balances:
 *                   type: object
 *                   properties:
 *                     shielded:
 *                       type: object
 *                     unshielded:
 *                       type: object
 *                     dust:
 *                       type: number
 *                 coins:
 *                   type: object
 *                   properties:
 *                     shieldedAvailable:
 *                       type: number
 *                     unshieldedAvailable:
 *                       type: number
 */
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

/**
 * @swagger
 * /api/wallet/addresses:
 *   get:
 *     summary: Get wallet addresses
 *     description: Returns all wallet addresses
 *     responses:
 *       200:
 *         description: Addresses retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 addresses:
 *                   type: object
 */
export async function getAddresses(_: Request, res: Response) {
  const addresses = await walletService.getAddresses();
  res.json({ ok: true, addresses });
}

/**
 * @swagger
 * /api/wallet/addresses/encode:
 *   get:
 *     summary: Encode addresses from keys
 *     description: Returns encoded addresses from wallet keys
 *     responses:
 *       200:
 *         description: Addresses encoded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 encoded:
 *                   type: object
 */
export async function encodeAddresses(_: Request, res: Response) {
  const encoded = await walletService.encodeAddressesFromKeys();
  res.json({ ok: true, encoded });
}

/**
 * @swagger
 * /api/wallet/addresses/decode:
 *   get:
 *     summary: Decode address
 *     description: Decodes a Bech32m address
 *     parameters:
 *       - in: query
 *         name: address
 *         required: true
 *         schema:
 *           type: string
 *         description: The Bech32m address to decode
 *     responses:
 *       200:
 *         description: Address decoded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 decoded:
 *                   type: object
 */
export async function decodeAddress(req: Request, res: Response) {
  const bech32m = z.string().parse(req.query.address);
  const decoded = walletService.decodeAddress(bech32m);
  res.json({ ok: true, decoded });
}

/**
 * @swagger
 * /api/wallet/transfer:
 *   post:
 *     summary: Transfer tokens
 *     description: Performs a token transfer transaction
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               ttlMinutes:
 *                 type: integer
 *                 description: Time to live in minutes (optional)
 *               requiresUnshieldedSignature:
 *                 type: boolean
 *                 description: Whether unshielded signature is required (optional)
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     kind:
 *                       type: string
 *                       enum: [unshielded, shielded]
 *                     outputs:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           amount:
 *                             type: string
 *                           receiverAddress:
 *                             type: string
 *                           tokenType:
 *                             type: string
 *     responses:
 *       200:
 *         description: Transfer completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 transaction:
 *                   type: object
 */
export async function transfer(req: Request, res: Response) {
  const payload = transferSchema.parse(req.body);
  const result = await walletService.transfer(payload);
  res.json({ ok: true, transaction: result });
}

/**
 * @swagger
 * /api/wallet/dust/register:
 *   post:
 *     summary: Register dust generation
 *     description: Registers coins for dust generation
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               coinIndexes:
 *                 type: array
 *                 items:
 *                   type: integer
 *     responses:
 *       200:
 *         description: Dust registration completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 transaction:
 *                   type: object
 */
export async function registerDust(req: Request, res: Response) {
  const payload = indexSchema.parse(req.body);
  const result = await walletService.registerDustGeneration(payload);
  res.json({ ok: true, transaction: result });
}

/**
 * @swagger
 * /api/wallet/dust/deregister:
 *   post:
 *     summary: Deregister dust generation
 *     description: Deregisters coins from dust generation
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               coinIndexes:
 *                 type: array
 *                 items:
 *                   type: integer
 *     responses:
 *       200:
 *         description: Dust deregistration completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 transaction:
 *                   type: object
 */
export async function deregisterDust(req: Request, res: Response) {
  const payload = indexSchema.parse(req.body);
  const result = await walletService.deregisterDustGeneration(payload);
  res.json({ ok: true, transaction: result });
}

/**
 * @swagger
 * /api/wallet/dust/redesignate:
 *   post:
 *     summary: Redesignate dust generation
 *     description: Redesignates dust generation to a new address
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               coinIndexes:
 *                 type: array
 *                 items:
 *                   type: integer
 *               receiverDustAddress:
 *                 type: string
 *     responses:
 *       200:
 *         description: Dust redesignation completed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 transaction:
 *                   type: object
 */
export async function redesignateDust(req: Request, res: Response) {
  const payload = redesignateSchema.parse(req.body);
  const result = await walletService.redesignateDustGeneration(payload);
  res.json({ ok: true, transaction: result });
}

/**
 * @swagger
 * /api/wallet/swap/init:
 *   post:
 *     summary: Initialize swap
 *     description: Initializes and finalizes a token swap transaction
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               offeredToken:
 *                 type: string
 *               offeredAmount:
 *                 type: string
 *               requestedToken:
 *                 type: string
 *               requestedAmount:
 *                 type: string
 *               requesterShieldedAddress:
 *                 type: string
 *               ttlMinutes:
 *                 type: integer
 *                 description: Time to live in minutes (optional)
 *     responses:
 *       200:
 *         description: Swap initialized successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                   example: true
 *                 finalizedTx:
 *                   type: object
 */
export async function initSwap(req: Request, res: Response) {
  const payload = initSwapSchema.parse(req.body);
  const finalizedTx = await walletService.initAndFinalizeSwap(payload);
  res.json({ ok: true, finalizedTx });
}
