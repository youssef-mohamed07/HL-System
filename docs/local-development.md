# Local Development

## Tooling

- Node 20+
- pnpm 9.15+
- Docker Desktop
- Optional: TablePlus / pgAdmin, Redis Insight

## First-time setup

```bash
cp .env.example .env
pnpm install

# Infra only
docker compose -f docker/docker-compose.yml up -d postgres redis minio mailpit

# Database
pnpm db:generate
pnpm db:migrate
pnpm db:seed

# Apps
pnpm dev
```

## Useful URLs

| Service       | URL                                 |
| ------------- | ----------------------------------- |
| Web           | http://localhost:3000               |
| Admin         | http://localhost:3001               |
| API           | http://localhost:4000/api/v1        |
| Swagger       | http://localhost:4000/docs          |
| Health        | http://localhost:4000/api/v1/health |
| Mailpit UI    | http://localhost:8025               |
| MinIO API     | http://localhost:9000               |
| MinIO Console | http://localhost:9001               |

## Working in a single package

```bash
pnpm --filter @hl/api dev
pnpm --filter @hl/web dev
pnpm --filter @hl/admin dev
pnpm --filter @hl/database db:studio
```

## Git hooks

Husky runs:

- `pre-commit` → lint-staged (Prettier)
- `commit-msg` → commitlint (conventional commits)

Example:

```bash
git commit -m "feat(auth): add refresh token rotation"
```

## Environment validation

API boots through `@hl/config` Zod schemas. Missing/invalid secrets fail fast with a clear field error map.

## Troubleshooting

**Prisma RLS blocks seed/login**  
Seed and auth repositories set `app.is_platform_admin` / `app.current_tenant_id` inside transactions. If you run ad-hoc SQL, set those variables first.

**MinIO warnings on API boot**  
API continues if MinIO is briefly unavailable; ensure the `minio` container is healthy before testing uploads.

**Port conflicts**  
Adjust ports in `.env` and Compose mappings.
