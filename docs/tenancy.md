# Tenancy & Row-Level Security

## Model

**Shared PostgreSQL database** with `tenant_id` on every tenant-scoped table, enforced by **PostgreSQL Row-Level Security (RLS)**.

Chosen because it scales to hundreds/thousands of agencies with lower ops cost than schema-per-tenant or database-per-tenant, while still providing DB-level isolation.

## Hierarchy

```text
Platform
├── Super Admin (cross-tenant)
└── Tenant N
      ├── Admin
      ├── Managers
      ├── Talents
      └── Clients
```

## Session variables

Every authenticated DB transaction sets:

| Variable                | Purpose                                             |
| ----------------------- | --------------------------------------------------- |
| `app.current_tenant_id` | UUID of active tenant (empty for platform-only ops) |
| `app.is_platform_admin` | `'true'` / `'false'`                                |

Helpers:

- `app_current_tenant_id()`
- `app_is_platform_admin()`

Policies follow the pattern:

```sql
USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
```

## Application wiring

`TenantContextService.runWithContext()` wraps work in a Prisma interactive transaction and applies `set_config(..., true)` (`SET LOCAL` semantics).

**Rule:** Never query tenant-scoped tables outside a context-aware transaction from application code.

## Tables

| RLS                | Tables                                                                                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Enabled            | `users`, `user_credentials`, `tenant_memberships`, `roles`, `user_roles`, `files`, `subscriptions`, `sessions`, `refresh_tokens`, `audit_logs` |
| Not RLS (platform) | `tenants`, `plans`, `platform_users`, `permissions`, `services`, `role_permissions`                                                            |

`roles` allows SELECT on system templates (`tenant_id IS NULL`) so tenants can copy templates; writes to templates require platform admin.

## Platform Super-Admin bypass

Platform operators set `app.is_platform_admin = true`. Policies grant full access. Prefer this over a second database role in v1 for operational simplicity.

## Login sequence (tenant)

1. Resolve tenant by slug (`tenants` — no RLS)
2. Open transaction + set `current_tenant_id`
3. Load user + credentials + roles under RLS
4. Issue JWT containing `tenantId` + permissions

## Future hardening

- Dedicated non-superuser DB role for the API (so FORCE RLS cannot be bypassed by table owner)
- Optional platform impersonation header with audited break-glass flow
- Tenant-level connection pooling strategies if pool fragmentation appears at large scale
