# MCP API Project — Products & Auth REST API

A layered TypeScript + Express 5 REST API with Zod validation, framework-agnostic services (ready to be reused by an MCP server), atomic JSON file persistence, and JWT access + rotating refresh token authentication.

---

## Project Structure

```text
├── data/
│   └── products.json              # Active 20-product JSON store
├── src/
│   ├── config/env.ts              # Zod-validated environment configuration
│   ├── controllers/               # Thin HTTP handlers (req/res -> services)
│   ├── database/db.json           # Original product seed dataset
│   ├── middlewares/               # Auth, MCP auth, RBAC/scope, Zod validation, rate limiting, error handling
│   ├── mcp/                       # MCP server and tool registrations reusing services/
│   ├── repositories/              # Data access (atomic JSON products, users, hashed refresh sessions)
│   ├── routes/                    # Express route definitions (/api/health, /api/auth, /api/products, /mcp)
│   ├── services/                  # Framework-agnostic business logic (reusable by MCP servers)
│   ├── types/                     # TypeScript interfaces and Express request augmentations
│   ├── utils/                     # AppError classes, crypto helpers, JWT helpers, asyncHandler
│   ├── validators/                # Zod schemas for requests and query params
│   ├── app.ts                     # Express app setup
│   └── server.ts                  # HTTP server bootstrap & graceful shutdown
├── .env
├── .gitignore
├── package.json
└── tsconfig.json
```

---

## Why `dist/` Exists & Production Deployment

Even without a UI/frontend, **TypeScript (`src/*.ts`) must be compiled to JavaScript (`dist/*.js`) for Node.js production runs**:

- **Development (`npm run server:dev`)**: Uses `tsx --watch src/server.ts` to run TypeScript directly on the fly — no `dist/` needed locally.
- **Production (`npm run server:build` → `npm start`)**: Runs `tsc` to emit compiled JavaScript into `dist/`, and `npm start` executes `node dist/server.js`. Compiling ahead of time removes runtime `tsx`/`typescript` overhead and catches type errors before going live.
- **Git vs. Live Server**: Keep `dist/` out of Git (it is listed in `.gitignore`). On your deployment platform / CI pipeline / Dockerfile, run `npm run server:build` during the build step and `npm start` as the start command.

---

## Setup & Scripts

### Environment Variables (`.env`)

| Variable | Default / Example | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Server port |
| `HOST` | `http://localhost` | Host URL used in startup log |
| `NODE_ENV` | `development` | `development` \| `test` \| `production` (`Secure` cookies enabled in `production`) |
| `JWT_ACCESS_SECRET` | *(>= 32 chars)* | Secret for signing short-lived access tokens |
| `JWT_REFRESH_SECRET` | *(>= 32 chars)* | Separate secret for signing refresh tokens |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Access token TTL (e.g. `15m`) |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Refresh token & cookie TTL (e.g. `7d`) |
| `DATA_FILE_PATH` | `data/products.json` | Path to product JSON datastore |
| `CORS_ORIGIN` | `http://localhost:3000` | Comma-separated allowed CORS origins |

### NPM Scripts

```bash
npm run server:dev   # Start dev server with watch mode (tsx)
npm run typecheck    # Run TypeScript compiler checks (tsc --noEmit)
npm run server:build # Compile TypeScript to dist/
npm start            # Run compiled production server (node dist/server.js)
```

---

## Seeded Demo Accounts

| Role | Email | Password | Scopes |
| :--- | :--- | :--- | :--- |
| `admin` | `admin@stackwise.dev` | `Admin@12345` | `products:read`, `products:write`, `products:delete`, `auth:read` |
| `editor` | `editor@stackwise.dev` | `Editor@12345` | `products:read`, `products:write`, `auth:read` |
| `viewer` | `viewer@stackwise.dev` | `Viewer@12345` | `products:read`, `auth:read` |

---

## API Endpoints

Base URL: `http://localhost:3000/api`

### Health

#### `GET /api/health`
Returns service health status.

- **Auth:** Public
- **Response (`200 OK`):**
  ```json
  {
    "status": "ok",
    "timestamp": "2026-12-01T20:39:52.722Z"
  }
  ```

---

### Authentication & Session Management (`/api/auth`)

Refresh tokens are issued as `HttpOnly`, `SameSite=Strict` (`Secure` in `production`) cookies scoped to `/api/auth` and stored server-side as SHA-256 hashes tied to a `familyId`.

For non-browser clients (Postman/MCP/scripts), `/api/auth/refresh` and `/api/auth/logout` also accept the refresh token via `body.refreshToken` or the `x-refresh-token` header. Passing header `x-token-delivery: body` on `login` or `refresh` also includes `refreshToken` in the JSON response.

#### `POST /api/auth/login`
Authenticates a user and starts a new refresh token family.

- **Auth:** Public (rate-limited)
- **Body:**
  ```json
  {
    "email": "admin@stackwise.dev",
    "password": "Admin@12345"
  }
  ```
- **Response (`200 OK`):** Sets `refreshToken` cookie and returns:
  ```json
  {
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "expiresIn": "15m",
    "user": {
      "id": "usr_admin_001",
      "email": "admin@stackwise.dev",
      "name": "StackWise Admin",
      "role": "admin",
      "scopes": ["products:read", "products:write", "products:delete", "auth:read"]
    }
  }
  ```

#### `POST /api/auth/refresh`
Rotates the refresh token within the same `familyId` and issues a new access + refresh token pair.

- **Auth:** Refresh token via `refreshToken` cookie, `body.refreshToken`, or `x-refresh-token` header (rate-limited)
- **Reuse Detection:** Replaying an already-rotated or revoked refresh token immediately revokes the entire `familyId`, clears the cookie, and returns `401 Unauthorized`.
- **Response (`200 OK`):** Sets rotated `refreshToken` cookie and returns a new `{ accessToken, tokenType, expiresIn, user }`.

#### `POST /api/auth/logout`
Revokes the active refresh token family and clears the `refreshToken` cookie.

- **Auth:** Optional refresh token via cookie, `body.refreshToken`, or `x-refresh-token` header
- **Response (`200 OK`):**
  ```json
  {
    "message": "Logged out successfully"
  }
  ```

#### `GET /api/auth/me`
Returns the currently authenticated user's profile.

- **Auth:** Bearer access token (`Authorization: Bearer <accessToken>`)
- **Response (`200 OK`):** `{ "user": { ... } }`

---

### Products (`/api/products`)

#### `GET /api/products`
Lists products with filtering, full-text search, sorting, and pagination.

- **Auth:** Public
- **Query Parameters:**

| Param | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `category` | `string` | — | Case-insensitive exact category match (e.g. `Audio`, `Peripherals`) |
| `vendor` | `string` | — | Case-insensitive exact vendor match (e.g. `KeyForge Labs`) |
| `tag` | `string` | — | Case-insensitive match inside `tags[]` |
| `inStock` | `true \| false \| 1 \| 0` | — | Filter by stock availability |
| `minPrice` | `number >= 0` | — | Minimum product price |
| `maxPrice` | `number >= 0` | — | Maximum product price (must be `>= minPrice`) |
| `q` | `string` | — | Case-insensitive search across `title`, `description`, `sku`, and `tags` |
| `sortBy` | `price \| created_at \| rating` | `created_at` | Sort field |
| `sortOrder` | `asc \| desc` | `desc` | Sort direction |
| `page` | `integer >= 1` | `1` | Page number |
| `limit` | `integer (1..100)` | `10` | Page size |

- **Response (`200 OK`):**
  ```json
  {
    "data": [ ... ],
    "meta": {
      "total": 20,
      "page": 1,
      "limit": 10,
      "totalPages": 2,
      "hasNextPage": true,
      "hasPrevPage": false
    }
  }
  ```

#### `GET /api/products/:id`
Fetches a single product by its 14-digit numeric `id`.

- **Auth:** Public
- **Params:** `id` — 14-digit numeric string (`^\d{14}$`)
- **Response (`200 OK`):** `{ "data": { ...product } }`
- **Errors:** `400` (invalid ID format), `404` (product not found)

#### `POST /api/products`
Creates a new product, generates a unique 14-digit `id` and ISO `created_at` timestamp, and persists it atomically to `data/products.json`.

- **Auth:** Bearer token with role `admin` or `editor` and scope `products:write`
- **Body:**
  ```json
  {
    "sku": "SW-KB-90001",
    "title": "ChronoPad Macro Keypad",
    "description": "6-key programmable CNC aluminum macro pad.",
    "vendor": "KeyForge Labs",
    "category": "Peripherals",
    "tags": ["macro-pad", "mechanical"],
    "price": 79.0,
    "compare_at_price": 95.0,
    "currency": "USD",
    "image_url": "https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=800&q=80",
    "in_stock": true,
    "stock_quantity": 25,
    "weight_grams": 290,
    "rating": 4.8,
    "review_count": 12
  }
  ```
  *(Optional with defaults: `tags` `[]`, `compare_at_price` `null`, `currency` `"USD"`, `in_stock` derived from `stock_quantity > 0`, `rating` `0`, `review_count` `0`.)*
- **Response (`201 Created`):** `{ "data": { ...createdProduct } }`
- **Errors:** `400` (validation error), `401` (unauthorized), `403` (missing role/scope), `409` (duplicate SKU)

#### `PATCH /api/products/:id`
Partially updates an existing product (`id` and `created_at` are immutable).

- **Auth:** Bearer token with role `admin` or `editor` and scope `products:write`
- **Params:** `id` — 14-digit numeric string
- **Body:** One or more updatable product fields (`sku`, `title`, `description`, `vendor`, `category`, `tags`, `price`, `compare_at_price`, `currency`, `image_url`, `in_stock`, `stock_quantity`, `weight_grams`, `rating`, `review_count`)
- **Response (`200 OK`):** `{ "data": { ...updatedProduct } }`
- **Errors:** `400`, `401`, `403`, `404`, `409` (SKU already owned by another product)

#### `DELETE /api/products/:id`
Deletes a product by its 14-digit `id`.

- **Auth:** Bearer token with role `admin` and scope `products:delete`
- **Params:** `id` — 14-digit numeric string
- **Response (`200 OK`):** `{ "message": "Product deleted", "data": { ...deletedProduct } }`
- **Errors:** `400`, `401`, `403`, `404`

---

### MCP Server (`/mcp`)

Streamable HTTP MCP endpoint (`POST /mcp`, plus standard Streamable HTTP handling) wired directly into [src/app.ts](src/app.ts) and powered by the same `productService` and `userRepository`.

- **Authentication & Valid User Check:**
  - Read/discovery requests (`initialize`, `tools/list`, `list_products`, `get_product`) work publicly.
  - If an `Authorization: Bearer <accessToken>` header is provided on `/mcp`, [mcpAuthMiddleware](src/middlewares/mcp-auth.middleware.ts) verifies the JWT and confirms the user exists in `UserRepository` (`401` if invalid/expired or user does not exist).
  - Before executing any modification tool (`create_product`, `update_product`, `delete_product`) or `whoami`, both `mcpAuthMiddleware` (`401`) and the tool handler (`assertAuthorizedUser`) enforce a valid authenticated user plus the required role and scopes.

#### Registered MCP Tools

| Tool | Auth Required | Role / Scope | Description |
| :--- | :--- | :--- | :--- |
| `list_products` | Public | — | Filter, search (`q`), sort, and paginate products |
| `get_product` | Public | — | Fetch a single product by 14-digit `id` |
| `whoami` | Bearer token | Valid user | Return authenticated user's `id`, `email`, `name`, `role`, `scopes` |
| `create_product` | Bearer token | `admin` or `editor` · `products:write` | Create a new product (14-digit `id`, ISO `created_at`, unique `sku`) |
| `update_product` | Bearer token | `admin` or `editor` · `products:write` | Partially update a product by `id` |
| `delete_product` | Bearer token | `admin` · `products:delete` | Delete a product by `id` |

#### Example MCP `curl` Requests

```bash
# List available MCP tools
curl -s -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'

# Call read tool (no auth required)
curl -s -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_products","arguments":{"category":"Audio","limit":3}}}'

# Call modification tool (requires valid user's Bearer accessToken from POST /api/auth/login)
curl -s -X POST http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -d '{
    "jsonrpc": "2.0",
    "id": 3,
    "method": "tools/call",
    "params": {
      "name": "create_product",
      "arguments": {
        "sku": "SW-MCP-00001",
        "title": "MCP Studio Desk Lamp",
        "description": "Created securely through the /mcp endpoint.",
        "vendor": "FormWork Studio",
        "category": "Lighting",
        "tags": ["mcp", "lamp"],
        "price": 129,
        "image_url": "https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?auto=format&fit=crop&w=800&q=80",
        "stock_quantity": 10,
        "weight_grams": 500
      }
    }
  }'
```

---

### Connecting Remote AI Clients (`https://<your-host>/mcp`)

When exposing your local server via a public HTTPS URL (for example `https://clean-readers-smell.loca.lt`), your MCP endpoint is:

```text
https://clean-readers-smell.loca.lt/mcp
```

#### Important Notes for Tunneling & Authentication

- **LocalTunnel (`*.loca.lt`) interstitial page:** LocalTunnel returns an HTML reminder page unless the client sends `bypass-tunnel-reminder: true`. Clients that support custom headers (**Warp**, **Gemini CLI**, **Claude Code**) can pass it directly; **ChatGPT** and **Claude.ai** web connectors do not send custom headers, so use **Cloudflare Tunnel** (`npx cloudflared tunnel --url http://localhost:3000`) or **ngrok** (`ngrok http 3000`) for web connectors.
- **Bearer Token vs. OAuth 2.1:** Modification tools (`create_product`, `update_product`, `delete_product`) require a valid user's `Authorization: Bearer <accessToken>` from `POST /api/auth/login`.
  - **Warp Terminal**, **Gemini CLI**, and **Claude Code** support custom `headers` (all 6 tools work).
  - **ChatGPT** and **Claude.ai** web connectors support **No authentication** (public read tools `list_products` and `get_product` work) or **OAuth 2.1**.

#### 1. Warp Terminal

Add the snippet via **Warp → Settings → AI → MCP Servers → + Add** (or in `~/.warp/.mcp.json` / `.warp/.mcp.json`):

```json
{
  "mcpServers": {
    "products-mcp": {
      "url": "https://clean-readers-smell.loca.lt/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_ACCESS_TOKEN>",
        "bypass-tunnel-reminder": "true"
      }
    }
  }
}
```

#### 2. Gemini CLI

```bash
gemini mcp add --transport http --scope user products-mcp https://clean-readers-smell.loca.lt/mcp \
  --header "Authorization: Bearer <YOUR_ACCESS_TOKEN>" \
  --header "bypass-tunnel-reminder: true"
```

Or in `~/.gemini/settings.json` (`.gemini/settings.json`):

```json
{
  "mcpServers": {
    "products-mcp": {
      "httpUrl": "https://clean-readers-smell.loca.lt/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_ACCESS_TOKEN>",
        "bypass-tunnel-reminder": "true"
      }
    }
  }
}
```

Restart Gemini CLI and run `/mcp` to verify the tools load.

#### 3. Claude (Claude.ai / Claude Desktop / Claude Code)

- **Claude.ai / Claude Desktop (Remote Connector — use `cloudflared` or `ngrok`):**
  1. Open **Settings / Customize → Connectors → Add custom connector (`+`)**.
  2. Set **Name** to `Products API` and **Remote MCP server URL** to `https://<your-tunnel-url>/mcp`.
  3. Click **Add** (read tools `list_products` and `get_product` work with no auth).
- **Claude Code (CLI, supports custom headers):**
  ```bash
  claude mcp add --transport http products-mcp https://clean-readers-smell.loca.lt/mcp \
    --header "Authorization: Bearer <YOUR_ACCESS_TOKEN>" \
    --header "bypass-tunnel-reminder: true"
  ```

#### 4. ChatGPT (Web Custom Connector — use `cloudflared` or `ngrok`)

1. Open **ChatGPT → Settings → Apps & Connectors / Advanced settings** and enable **Developer mode**.
2. Go to **Apps / Connectors → Create** (or **Add custom MCP server**).
3. Enter **Name** (`Products API`), **Description**, **MCP Server URL** (`https://<your-tunnel-url>/mcp`), and select **No authentication** (supports `list_products` and `get_product`).
4. Click **Create** and select the connector from the chat composer `+` menu.

---

## Error Format

All errors are handled centrally and returned as JSON:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "path": "price",
        "message": "Price must be >= 0",
        "code": "too_small"
      }
    ]
  }
}
```

| Status | `error.code` | When |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` / `INVALID_JSON` / `BAD_REQUEST` | Invalid params, query, body, or malformed JSON |
| `401` | `UNAUTHORIZED` | Missing/invalid/expired token or refresh token reuse detected |
| `403` | `FORBIDDEN` | Insufficient role or scope |
| `404` | `NOT_FOUND` | Unknown route or product ID |
| `409` | `CONFLICT` | Duplicate product `sku` |
| `429` | `TOO_MANY_REQUESTS` | Rate limit exceeded |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected server error |
