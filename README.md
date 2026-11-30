# CobblERP — Footwear Manufacturing ERP & MES

Enterprise Resource Planning (ERP) and Manufacturing Execution System (MES) designed specifically for **Footwear Manufacturing**, powered by **Turborepo**, **IBM Carbon Design System**, **Next.js 15 (Web)**, **Standard React Native (Mobile)**, **NestJS (API)**, and **Drizzle ORM** connected to **Neon Serverless PostgreSQL**.

---

## 🏗️ Architecture Overview

```
cobblERP/
├── apps/
│   ├── web/                     # Next.js 15 ERP product app + IBM Carbon Design System
│   ├── website/                 # Next.js 15 public marketing website (port 3001)
│   ├── api/                     # NestJS 11 REST API with Drizzle ORM service & CORS
│   └── mobile/                  # Standard React Native 0.76+ (Carbon Tokens + expo-updates)
├── packages/
│   ├── db/                      # Drizzle ORM footwear schemas, Neon HTTP client & migrations
│   ├── secrets/                 # Tenant secret envelope encryption & key rotation
│   ├── typescript-config/       # Shared tsconfig presets (nextjs, nestjs, react-native, base)
│   └── eslint-config/           # Shared ESLint presets
├── AGENTS.md                    # Core specifications, domain rules & agent directives
├── .env.example                 # Environment variables template
├── pnpm-workspace.yaml          # Monorepo workspaces definition
└── turbo.json                   # Turborepo task pipeline configuration
```

---

## 🎨 Design System: IBM Carbon

- **Web (`apps/web`)**: Implements official `@carbon/react` and `@carbon/icons-react` with `@use '@carbon/react'` SCSS baseline, supporting responsive Carbon Grid, DataTables, UI Shell, and Gray 100 industrial theme.
- **Mobile (`apps/mobile`)**: Built with **standard React Native** using direct IBM Carbon Design System tokens (`src/theme/carbon.ts`) based on Carbon color palettes, Plex typography scales, status tokens, and shop-floor tiles.
- **Expo Tooling Policy**: Carbon Design System does not support Expo managed workflows. The mobile app runs on bare React Native, using only `expo-updates` for pushing OTA bundle updates to factory scanners and tablets.

See [AGENTS.md](file:///Users/shoaibkn/Documents/lumin8/cobblERP/AGENTS.md) for detailed guidelines.

---

## ⚡ Quick Start

### 1. Prerequisites
- **Node.js**: `>= 18` (v20+ or v24 recommended)
- **pnpm**: `>= 9` (`npm install -g pnpm`)

### 2. Install Dependencies
```bash
pnpm install
```

### 3. Configure Database
Copy `.env.example` to `.env` and set your Neon connection string:
```bash
cp .env.example .env
```

---

## 🚀 Development & Build

```bash
# Start all apps concurrently (Web, Website, API, Mobile)
pnpm dev

# Check TypeScript types across all workspaces
pnpm check-types

# Build all applications
pnpm build

# Generate Drizzle migration files
pnpm db:generate

# Push schema directly to Neon DB
pnpm db:push

# Open Drizzle Studio web GUI
pnpm db:studio
```

---

## 🔐 Account Workflows

- **Sign-up**: email + password, 6-digit email OTP verification, then an onboarding step to join a pending workspace invitation, create a free factory workspace, or skip.
- **Sign-in**: password or passwordless email OTP. Users with pending invitations are routed to `/accept-invitation`.
- **Invitations**: workspace owners/admins invite teammates by email from Settings. Invitations expire after 7 days; the accept link is `/accept-invitation?id=<invitationId>`. Without `RESEND_API_KEY`, invitation links and OTP codes are logged to the server console.
- **Password recovery**: email OTP → verify code → set a new password.
- **Billing**: currently **emulated**. Plan selection in Settings → Billing & Plan is stored on the organization's `metadata` (`plan`, `billingStatus: "simulated"`). No external payment provider is contacted. A standalone payments service can be connected later without changing the web flow.

## 🧩 Application Modules

The signed-in home screen at `/` is the module hub with links to:

| Module | Route | Status |
| --- | --- | --- |
| Inventory | `/inventory` | Scaffold |
| Production | `/production` | Production floor dashboard |
| Sales | `/sales` | Scaffold |
| Wages | `/wages` | Scaffold |
| Sampling | `/sampling` | Scaffold |

Navigation uses a persistent Carbon UI Shell sidebar with nested module groups and an icon-rail collapse on desktop.

## 🔐 Secrets Management

- **Platform secrets** (DB URL, auth secret, Resend key, master key) live in host environment variables and are validated at server startup (`SECRETS_MASTER_KEYS`, `SECRETS_ACTIVE_KEY_VERSION`).
- **Tenant secrets** live in `organization_secrets`, scoped to one organization, with AES-256-GCM envelope encryption. Ciphertext is bound to `organizationId:kind:name`, so a value cannot be moved between tenants or fields.
- Every create/update/use/delete/rotate writes an `organization_secret_events` audit row without secret material.
- Only workspace owners/admins can manage secrets or read them through server routes.
- Key rotation: add a new key to `SECRETS_MASTER_KEYS`, run `pnpm secrets:rotate --from=v1 --to=v2`, switch `SECRETS_ACTIVE_KEY_VERSION`, verify, then retire the old key.
- Generate a key with `pnpm secrets:keygen`. Back up the key map securely.

## 🔌 Shoetech Oracle Connection

Settings → **Shoetech DB** lets workspace owners/admins connect a read-only Oracle database:

- Toggle **Connect Shoetech**, then enter host, port, service name, username, and password.
- **Test connection** returns the Oracle server version or the connection error.
- The Oracle password is stored in the tenant secret store with envelope encryption; it is never returned to the browser.
- The temporary SQL console accepts `SELECT` / `WITH … SELECT` only and runs each query in an Oracle `SET TRANSACTION READ ONLY` transaction with row and time limits.
- Configure `SECRETS_MASTER_KEYS` / `SECRETS_ACTIVE_KEY_VERSION` and optionally `SHOETECH_ALLOWED_HOSTS` (see `.env.example`).

## 👞 Footwear Manufacturing Domain Modules

1. **Shoe Styles & BOM**: Specifications for Goodyear Welted, Blake, Cemented constructions, lasts, and multi-component Bill of Materials.
2. **Clicking & Cutting**: Leather hide grading, pattern nesting, and die cutting.
3. **Closing & Stitching**: Skiving, edge inking, lining seams, and upper assembly.
4. **Lasting & Bottoming**: Toe lasting, welt stitching, and bottom cork filling.
5. **Soling & Assembly**: Vibram lug, leather sole, or cupsole attaching and edge burnishing.
6. **Finishing & QC**: Final AQL audits, cream polishing, box tagging, and warehouse intake.
