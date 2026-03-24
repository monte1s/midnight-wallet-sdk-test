import express from "express";
import { walletRouter } from "./routes/wallet-routes.js";
import { errorHandler } from "./middleware/error-handler.js";

export function createApp() {
  const app = express();

  app.use(express.json({ limit: "1mb" }));
  app.use("/api", walletRouter);
  app.use(errorHandler);

  return app;
}
