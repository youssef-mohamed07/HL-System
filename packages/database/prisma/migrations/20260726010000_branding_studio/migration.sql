-- Phase 15: Branding Studio

DO $$ BEGIN
  CREATE TYPE "BrandKitStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TYPE "CrmFileFolder" ADD VALUE IF NOT EXISTS 'PACKAGING';
ALTER TYPE "CrmFileFolder" ADD VALUE IF NOT EXISTS 'PRINT';

CREATE TABLE IF NOT EXISTS "client_brand_kits" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "client_id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "status" "BrandKitStatus" NOT NULL DEFAULT 'DRAFT',
  "colors" JSONB NOT NULL DEFAULT '[]',
  "typography" JSONB NOT NULL DEFAULT '[]',
  "guidelines" JSONB NOT NULL DEFAULT '{}',
  "checklist" JSONB NOT NULL DEFAULT '[]',
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3),
  "created_by" UUID,
  "updated_by" UUID,
  CONSTRAINT "client_brand_kits_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "client_brand_kits_tenant_id_client_id_name_key"
  ON "client_brand_kits"("tenant_id", "client_id", "name");
CREATE INDEX IF NOT EXISTS "client_brand_kits_tenant_id_idx" ON "client_brand_kits"("tenant_id");
CREATE INDEX IF NOT EXISTS "client_brand_kits_tenant_id_client_id_idx" ON "client_brand_kits"("tenant_id", "client_id");
CREATE INDEX IF NOT EXISTS "client_brand_kits_tenant_id_status_idx" ON "client_brand_kits"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "client_brand_kits_tenant_id_deleted_at_idx" ON "client_brand_kits"("tenant_id", "deleted_at");

DO $$ BEGIN
  ALTER TABLE "client_brand_kits" ADD CONSTRAINT "client_brand_kits_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "client_brand_kits" ADD CONSTRAINT "client_brand_kits_client_id_fkey"
    FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "client_brand_kits" ADD CONSTRAINT "client_brand_kits_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "client_brand_kits" ADD CONSTRAINT "client_brand_kits_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- RLS
DO $$ DECLARE t text := 'client_brand_kits';
BEGIN
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
  EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_tenant_isolation', t);
  EXECUTE format(
    'CREATE POLICY %I ON %I USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id()) WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id())',
    t || '_tenant_isolation', t
  );
END $$;
