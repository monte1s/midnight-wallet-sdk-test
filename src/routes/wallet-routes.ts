import { Router } from "express";
import {
  decodeAddress,
  deregisterDust,
  encodeAddresses,
  getAddresses,
  getState,
  health,
  initSwap,
  initWallet,
  registerDust,
  redesignateDust,
  stopWallet,
  transfer
} from "../controllers/wallet-controller.js";

export const walletRouter = Router();

walletRouter.get("/health", health);
walletRouter.post("/wallet/init", initWallet);
walletRouter.post("/wallet/stop", stopWallet);

walletRouter.get("/wallet/state", getState);
walletRouter.get("/wallet/addresses", getAddresses);
walletRouter.get("/wallet/addresses/encode", encodeAddresses);
walletRouter.get("/wallet/addresses/decode", decodeAddress);

walletRouter.post("/wallet/transfer", transfer);
walletRouter.post("/wallet/dust/register", registerDust);
walletRouter.post("/wallet/dust/deregister", deregisterDust);
walletRouter.post("/wallet/dust/redesignate", redesignateDust);

walletRouter.post("/wallet/swap/init", initSwap);
