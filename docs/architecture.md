# Architecture

## Goals

HighLevel ERP is designed as a commercial multi-tenant SaaS platform. The foundation prioritizes:

1. **Strict tenant isolation** (application + database RLS)
2. **Modular feature growth** without core rewrites
3. **Shared contracts** across API and frontends
4. **Operational clarity** for Platform Super-Admins

## Monorepo boundaries

```text
apps/*          Deployable applications (API, web, admin)
packages/*      Shared libraries (no deployables)
docker/*        Runtime packaging
docs/*          Engineering documentation
```

Package dependency direction:

```text
apps/api  → @hl/database, @hl/auth, @hl/shared, @hl/config
apps/web  → @hl/ui, @hl/auth, @hl/shared
apps/admin → @hl/ui, @hl/auth, @hl/shared
@hl/database → @hl/auth, @hl/shared
@hl/auth → @hl/shared
```

Apps never import each other. Domain rules live in packages or module `domain/` folders.

## NestJS Clean Architecture

Each API feature module is structured as:

```text
modules/<feature>/
  domain/           Entities, value objects, ports
  application/      Use-cases / application services
  infrastructure/   Prisma repositories, adapters
  presentation/     Controllers, DTOs, HTTP guards
```

**Why:** Controllers stay thin; business rules are testable without Nest; Prisma can be replaced without rewriting use-cases.

Cross-cutting infrastructure lives in `apps/api/src/infrastructure`:

- Prisma + tenant context
- Redis
- BullMQ queues / workers
- MinIO
- Socket.IO gateway skeleton

## Frontend architecture

- **Next.js 15 App Router** for agency (`web`) and platform (`admin`) surfaces
- **TanStack Query** for server state
- **Zustand** for auth/session client state
- **React Hook Form + Zod** for forms
- **@hl/ui** for shared primitives (shadcn-style)

Business UI is intentionally absent in foundation. The shells prove auth, routing, and API wiring.

## Extensibility model

New agency services (beyond Social Media / Branding / Website) are added by:

1. Seeding a row in `services`
2. Adding permission namespaces (`crm:*`, `project:*`, …)
3. Creating an independent Nest module under `modules/`

No changes to tenancy, auth, or RBAC core are required.

## Non-goals (foundation)

- CRM / Projects / Tasks / Finance / HR / AI
- Full billing provider integration
- Kubernetes manifests (Compose + checklist only)
- Production email provider (Mailpit + queue stub)
