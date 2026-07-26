# HighLevel ERP

Enterprise multi-tenant SaaS platform for creative and marketing agencies.

**Foundation + Core Business Domain (Phase 2)** — Auth, Tenancy (RLS), RBAC, Platform Super-Admin, Storage, and org structure (Business Units, Services, Teams, Departments, Positions, Client Workspaces, Tags, Labels, Custom Fields). CRM / Projects / Tasks / Finance / HR / AI are not implemented yet.

## Architecture at a glance

| Layer          | Technology                                     |
| -------------- | ---------------------------------------------- |
| Monorepo       | Turborepo + pnpm workspaces                    |
| API            | NestJS (Clean Architecture)                    |
| Web / Admin    | Next.js 15 App Router                          |
| DB             | PostgreSQL + Prisma + Row-Level Security       |
| Cache / Jobs   | Redis + BullMQ                                 |
| Storage        | MinIO (S3-compatible)                          |
| Auth           | JWT access + rotating refresh tokens, Argon2id |
| Access control | Dynamic RBAC (`resource:action`)               |

**Tenancy model:** shared database + `tenant_id` + PostgreSQL RLS  
**Admin hierarchy:** Platform Super-Admin + Tenant Admin

## Repository layout

```text
apps/
  api/      NestJS API
  web/      Agency app
  admin/    Platform Super-Admin console
packages/
  database/ Prisma schema, migrations, RLS, seed
  auth/     Permissions, roles, JWT types
  shared/   Cross-cutting types & constants
  config/   Zod env validation
  ui/       Shared shadcn-style components
docker/     Compose + Dockerfiles + nginx
docs/       Architecture documentation
```

## Quick start (local)

### Prerequisites

- Node.js 20+
- pnpm 9+
- Docker Desktop (Postgres, Redis, MinIO, Mailpit)

### 1. Install

```bash
cp .env.example .env
pnpm install
```

### 2. Start infrastructure

```bash
docker compose -f docker/docker-compose.yml up -d postgres redis minio mailpit
```

### 3. Migrate & seed

```bash
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

### 4. Run apps

```bash
pnpm dev
```

| App            | URL                          |
| -------------- | ---------------------------- |
| Agency web     | http://localhost:3000        |
| Platform admin | http://localhost:3001        |
| API            | http://localhost:4000/api/v1 |
| Swagger        | http://localhost:4000/docs   |
| Mailpit        | http://localhost:8025        |
| MinIO console  | http://localhost:9001        |

### Seed credentials

| Actor                      | Email                      | Password                  |
| -------------------------- | -------------------------- | ------------------------- |
| Platform Super-Admin       | `platform@highlevel.local` | `PlatformAdmin!ChangeMe1` |
| Demo Tenant Admin (`acme`) | `admin@acme.local`         | `TenantAdmin!ChangeMe1`   |

Change these before any shared or production environment.

## Documentation

- [Architecture](docs/architecture.md)
- [Tenancy & RLS](docs/tenancy.md)
- [Auth & RBAC](docs/auth-rbac.md)
- [Local development](docs/local-development.md)
- [Deployment](docs/deployment.md)

## Scripts

| Script                                       | Description                               |
| -------------------------------------------- | ----------------------------------------- |
| `pnpm dev`                                   | Start all apps in watch mode              |
| `pnpm build`                                 | Build all packages and apps               |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | Quality gates                             |
| `pnpm db:*`                                  | Prisma generate / migrate / seed / studio |

## Phase 2 — Core business APIs

| Resource          | Path                                       |
| ----------------- | ------------------------------------------ |
| Business Units    | `/api/v1/business-units`                   |
| Services          | `/api/v1/services` (+ `/services/catalog`) |
| Teams / Members   | `/api/v1/teams`, `/api/v1/team-members`    |
| Departments       | `/api/v1/departments`                      |
| Positions         | `/api/v1/positions`                        |
| Client Workspaces | `/api/v1/client-workspaces`                |
| Tags / Labels     | `/api/v1/tags`, `/api/v1/labels`           |
| Custom Fields     | `/api/v1/custom-fields`                    |

Agency UI: http://localhost:3000/app/*

## Next modules (after Phase 2 review)

CRM → Projects/Tasks → Client Portal → Finance → HR → Automation/AI
