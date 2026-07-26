# Deployment

## Environments

| Env                 | Compose file                     | Notes                                  |
| ------------------- | -------------------------------- | -------------------------------------- |
| Local               | `docker/docker-compose.yml`      | Includes Mailpit, exposed DB ports     |
| Production-oriented | `docker/docker-compose.prod.yml` | Nginx edge, Redis password, no Mailpit |

## Production checklist

1. Generate strong secrets for `JWT_*`, Postgres, Redis, MinIO
2. Set `NODE_ENV=production`
3. Restrict `CORS_ORIGINS` to real web/admin origins
4. Disable public Swagger (already gated to non-production in `main.ts`)
5. Run migrations as a controlled release step (`pnpm db:migrate`)
6. Do **not** run seed with demo passwords in production
7. Put TLS termination in front of Nginx (or managed LB)
8. Back up Postgres volumes on a schedule
9. Configure object-storage lifecycle / versioning policies
10. Wire CI deploy job (stubbed in `.github/workflows/ci.yml`)

## Suggested release flow

```bash
# Build images
docker compose -f docker/docker-compose.prod.yml build

# Migrate (from CI or a one-off migrate container)
DATABASE_URL=... pnpm db:migrate

# Roll out
docker compose -f docker/docker-compose.prod.yml up -d
```

## Health checks

- API: `GET /api/v1/health` → `{ status, checks: { api, database, redis } }`
- Compose healthchecks cover Postgres/Redis/MinIO

## Scaling notes

- API is horizontally scalable behind Nginx; use sticky sessions only if Socket.IO rooms require it (or use Redis adapter — future)
- BullMQ workers can be split into a dedicated process when job volume grows
- RLS + shared DB scales well; monitor connection pool size per API replica
- For enterprise isolation contracts later, schema/DB-per-tenant can be introduced as an opt-in tier without rewriting domain modules

## Out of scope (for now)

- Kubernetes / Helm
- Terraform / cloud IaC
- Managed Postgres / ElastiCache / S3 equivalents (compose uses self-hosted equivalents)
