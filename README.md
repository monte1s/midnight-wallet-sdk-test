# Midnight Wallet SDK Backend (Node.js)

Structured Node.js + TypeScript backend for testing Midnight Wallet SDK flows from an API.

## Project Structure

```text
src/
  app.ts
  server.ts
  config/
    env.ts
    wallet-config.ts
  controllers/
    wallet-controller.ts
  middleware/
    error-handler.ts
  routes/
    wallet-routes.ts
  services/
    wallet-service.ts
  types/
    wallet-types.ts
  utils/
    key-derivation.ts
```

## 1) Install

```bash
npm install
```

## 2) Configure

Copy `.env.example` to `.env` and adjust values:

```bash
cp .env.example .env
```

## 3) Run

```bash
npm run dev
```

## API Documentation

Once the server is running, you can access the interactive API documentation at:

**http://localhost:3000/api-docs**

This provides a Swagger UI interface where you can explore all available endpoints, view request/response schemas, and test the APIs directly from your browser.

## API Endpoints

Base path: `/api`

- `GET /health`
- `POST /wallet/init`
- `POST /wallet/stop`
- `GET /wallet/state`
- `GET /wallet/addresses`
- `GET /wallet/addresses/encode`
- `GET /wallet/addresses/decode?address=<bech32m>`
- `POST /wallet/transfer`
- `POST /wallet/dust/register`
- `POST /wallet/dust/deregister`
- `POST /wallet/dust/redesignate`
- `POST /wallet/swap/init`

## Example Requests

### Initialize Wallet

```bash
curl -X POST http://localhost:3000/api/wallet/init
```

### Read State

```bash
curl http://localhost:3000/api/wallet/state
```

### Unshielded Transfer

```bash
curl -X POST http://localhost:3000/api/wallet/transfer \
  -H "Content-Type: application/json" \
  -d '{
    "requiresUnshieldedSignature": true,
    "items": [
      {
        "kind": "unshielded",
        "outputs": [
          {
            "amount": "1000000",
            "receiverAddress": "mn_addr_preprod1...",
            "tokenType": "0000000000000000000000000000000000000000000000000000000000000000"
          }
        ]
      }
    ]
  }'
```

### Shielded Transfer

```bash
curl -X POST http://localhost:3000/api/wallet/transfer \
  -H "Content-Type: application/json" \
  -d '{
    "items": [
      {
        "kind": "shielded",
        "outputs": [
          {
            "amount": "1000000",
            "receiverAddress": "mn_shield-addr_preprod1...",
            "tokenType": "0000000000000000000000000000000000000000000000000000000000000000"
          }
        ]
      }
    ]
  }'
```

### Register NIGHT for DUST

```bash
curl -X POST http://localhost:3000/api/wallet/dust/register \
  -H "Content-Type: application/json" \
  -d '{"coinIndexes":[0]}'
```

### Decode Address

```bash
curl "http://localhost:3000/api/wallet/addresses/decode?address=mn_addr_preprod1..."
```

## Notes

- Call `POST /wallet/init` before other wallet operations.
- This backend is designed for integration testing and SDK exploration.
- Keep real production seeds out of `.env` and use a secure key management strategy.
