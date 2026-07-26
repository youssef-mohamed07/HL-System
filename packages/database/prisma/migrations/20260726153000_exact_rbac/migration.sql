-- Separate external client identities from internal staff roles.
CREATE TYPE "RoleAudience" AS ENUM ('INTERNAL', 'CLIENT');

ALTER TABLE "roles"
  ADD COLUMN "audience" "RoleAudience" NOT NULL DEFAULT 'INTERNAL';

UPDATE "roles"
SET "audience" = 'CLIENT'
WHERE "key" = 'CLIENT';

CREATE TABLE "client_user_access" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "client_id" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "client_user_access_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "client_user_access_user_id_client_id_key"
  ON "client_user_access"("user_id", "client_id");
CREATE INDEX "client_user_access_tenant_id_user_id_idx"
  ON "client_user_access"("tenant_id", "user_id");
CREATE INDEX "client_user_access_tenant_id_client_id_idx"
  ON "client_user_access"("tenant_id", "client_id");

ALTER TABLE "client_user_access"
  ADD CONSTRAINT "client_user_access_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "client_user_access"
  ADD CONSTRAINT "client_user_access_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "client_user_access"
  ADD CONSTRAINT "client_user_access_client_id_fkey"
  FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "client_user_access" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "client_user_access" FORCE ROW LEVEL SECURITY;
CREATE POLICY client_user_access_tenant_isolation ON "client_user_access"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

-- Backfill existing client users using the existing explicit project membership
-- and legacy email association. Both paths are kept idempotent.
INSERT INTO "client_user_access" ("tenant_id", "user_id", "client_id")
SELECT DISTINCT u."tenant_id", u."id", c."id"
FROM "users" u
JOIN "user_roles" ur ON ur."user_id" = u."id" AND ur."tenant_id" = u."tenant_id"
JOIN "roles" r ON r."id" = ur."role_id" AND r."audience" = 'CLIENT'
JOIN "crm_clients" c ON c."tenant_id" = u."tenant_id"
  AND lower(c."email") = lower(u."email")
WHERE c."deleted_at" IS NULL
ON CONFLICT ("user_id", "client_id") DO NOTHING;

INSERT INTO "client_user_access" ("tenant_id", "user_id", "client_id")
SELECT DISTINCT pm."tenant_id", pm."user_id", p."client_id"
FROM "project_members" pm
JOIN "projects" p ON p."id" = pm."project_id" AND p."tenant_id" = pm."tenant_id"
JOIN "user_roles" ur ON ur."user_id" = pm."user_id" AND ur."tenant_id" = pm."tenant_id"
JOIN "roles" r ON r."id" = ur."role_id" AND r."audience" = 'CLIENT'
WHERE pm."deleted_at" IS NULL AND p."deleted_at" IS NULL
ON CONFLICT ("user_id", "client_id") DO NOTHING;
