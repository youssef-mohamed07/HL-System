# Auth & RBAC

## Authentication

### Tokens

| Token   | Type          | Lifetime | Storage                            |
| ------- | ------------- | -------- | ---------------------------------- |
| Access  | JWT           | ~15m     | Client memory / store              |
| Refresh | Opaque random | ~7d      | SHA-256 hash in DB (+ Redis-ready) |

Access JWT claims:

```ts
{
  sub: string;            // user or platform user id
  tenantId?: string|null;
  roleScope: 'PLATFORM' | 'TENANT';
  permissions: string[];
  sessionId: string;
  membershipId?: string|null;
}
```

### Password hashing

Argon2id via `argon2` package.

### Refresh rotation

1. Present refresh token
2. Hash and lookup
3. If already revoked → **reuse detection** → revoke entire token family
4. Otherwise rotate: revoke old, issue new hash in same family

### Endpoints

| Method | Path                           | Notes                                |
| ------ | ------------------------------ | ------------------------------------ |
| POST   | `/auth/platform/login`         | Super-Admin                          |
| POST   | `/auth/tenant/login`           | Agency users (requires `tenantSlug`) |
| POST   | `/auth/refresh`                | Rotate tokens                        |
| POST   | `/auth/logout`                 | Revoke session                       |
| POST   | `/auth/password-reset/request` | Stub + email queue                   |
| POST   | `/auth/invites/accept`         | Stub                                 |
| GET    | `/auth/me`                     | Current principal                    |

## Authorization (RBAC)

Permissions are **data-driven**, named `resource:action` (e.g. `user:invite`, `platform:tenant:write`).

### System role templates

- `PLATFORM_SUPER_ADMIN`
- `TENANT_ADMIN`
- `MANAGER`
- Talents: `ACCOUNT_MANAGER`, `GRAPHIC_DESIGNER`, `VIDEO_EDITOR`, `PHOTOGRAPHER`, `CREATIVE_DIRECTOR`, `MODERATOR`, `WEB_DEVELOPER`
- `CLIENT`

Templates are seeded with `tenant_id = null`. On tenant creation, TENANT-scoped templates are copied into the tenant.

### Enforcement

**API**

```ts
@RequirePermissions(Permissions.USER_READ)
@UseGuards(PermissionsGuard)
```

**Web**

```ts
useAuthStore.getState().can('user:invite');
```

Business code must check **permissions**, not role names, so agencies can customize role matrices without code changes.

### Reserved namespaces

Foundation seeds unused permissions for future modules:

- `crm:*`
- `project:*`
- `task:*`
- `finance:*`

## Security defaults

- Global JWT guard with `@Public()` escape hatch
- Helmet, CORS allowlist, ValidationPipe whitelist
- Nest Throttler rate limits
- Audit log entries for login and platform actions
