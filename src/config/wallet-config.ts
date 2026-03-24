import { InMemoryTransactionHistoryStorage } from "@midnight-ntwrk/wallet-sdk-unshielded-wallet";
import type { DefaultConfiguration } from "@midnight-ntwrk/wallet-sdk-facade";
import { env } from "./env.js";

export function buildWalletConfiguration(): DefaultConfiguration {
  return {
    networkId: env.MIDNIGHT_NETWORK_ID,
    costParameters: {
      additionalFeeOverhead: 300_000_000_000_000n,
      feeBlocksMargin: 5
    },
    relayURL: new URL(env.MIDNIGHT_RELAY_URL),
    provingServerUrl: new URL(env.MIDNIGHT_PROVING_SERVER_URL),
    indexerClientConnection: {
      indexerHttpUrl: env.MIDNIGHT_INDEXER_HTTP_URL,
      indexerWsUrl: env.MIDNIGHT_INDEXER_WS_URL
    },
    txHistoryStorage: new InMemoryTransactionHistoryStorage()
  };
}
