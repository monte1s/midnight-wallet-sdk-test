export type SupportedNetworkId = "preprod" | "preview" | "undeployed" | "mainnet";

export type TransferKind = "unshielded" | "shielded";

export interface TransferOutput {
  amount: string;
  receiverAddress: string;
  tokenType: string;
}

export interface TransferItem {
  kind: TransferKind;
  outputs: TransferOutput[];
}

export interface TransferRequest {
  ttlMinutes?: number;
  items: TransferItem[];
  requiresUnshieldedSignature?: boolean;
}

export interface RegisterDustRequest {
  coinIndexes: number[];
}

export interface DeregisterDustRequest {
  coinIndexes: number[];
}

export interface RedesignateDustRequest {
  coinIndexes: number[];
  receiverDustAddress: string;
}

export interface InitSwapRequest {
  offeredToken: string;
  offeredAmount: string;
  requestedToken: string;
  requestedAmount: string;
  requesterShieldedAddress: string;
  ttlMinutes?: number;
}
