import express from "express";
import swaggerUi from "swagger-ui-express";
import swaggerJsdoc from "swagger-jsdoc";
import { walletRouter } from "./routes/wallet-routes.js";
import { errorHandler } from "./middleware/error-handler.js";
import { env } from "./config/env.js";

const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Midnight Wallet SDK Backend API",
      version: "0.1.0",
      description: "API for testing Midnight wallet SDK flows",
    },
    servers: [
      {
        url: env.SERVER_URL,
        description: "Server URL",
      },
    ],
  },
  apis: ["./src/routes/*.ts", "./src/controllers/*.ts"], // Paths to files containing OpenAPI definitions
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

export function createApp() {
  const app = express();

  app.use(express.json({ limit: "1mb" }));

  // Swagger UI
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  app.use("/api", walletRouter);
  app.use(errorHandler);

  return app;
}
