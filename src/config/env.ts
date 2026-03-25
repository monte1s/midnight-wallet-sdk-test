import dotenv from "dotenv";
import { z } from "zod";
import type { SupportedNetworkId } from "../types/wallet-types.js";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  MIDNIGHT_NETWORK_ID: z.enum(["preprod", "preview", "undeployed", "mainnet"]).default("preprod"),
  MIDNIGHT_RELAY_URL: z.string().url(),
  MIDNIGHT_PROVING_SERVER_URL: z.string().url(),
  MIDNIGHT_INDEXER_HTTP_URL: z.string().url(),
  MIDNIGHT_INDEXER_WS_URL: z.string().url(),
  WALLET_SEED_HEX: z.string().regex(/^[0-9a-fA-F]+$/, "WALLET_SEED_HEX must be hex"),
  SERVER_URL: z.string().url()
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
}

export const env = parsed.data;

export function getNetworkId(): SupportedNetworkId {
  return env.MIDNIGHT_NETWORK_ID as SupportedNetworkId;
}
