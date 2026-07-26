-- Phase 16: Website Studio

DO $$ BEGIN
  CREATE TYPE "WebsiteWorkspaceStatus" AS ENUM (
    'DISCOVERY', 'WIREFRAMES', 'UI', 'DEVELOPMENT', 'QA', 'DEPLOYMENT', 'LIVE', 'ARCHIVED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "website_workspaces" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "client_id" UUID NOT NULL,
  "project_id" UUID,
  "name" TEXT NOT NULL,
  "status" "WebsiteWorkspaceStatus" NOT NULL DEFAULT 'DISCOVERY',
  "pages" JSONB NOT NULL DEFAULT '[]',
  "sitemap" JSONB NOT NULL DEFAULT '[]',
  "wireframes" JSONB NOT NULL DEFAULT '[]',
  "ui" JSONB NOT NULL DEFAULT '{}',
  "development" JSONB NOT NULL DEFAULT '{}',
  "qa" JSONB NOT NULL DEFAULT '{}',
  "deployment" JSONB NOT NULL DEFAULT '{}',
  "hosting" JSONB NOT NULL DEFAULT '{}',
  "domain" JSONB NOT NULL DEFAULT '{}',
  "cms" JSONB NOT NULL DEFAULT '{}',
  "seo" JSONB NOT NULL DEFAULT '{}',
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3),
  "created_by" UUID,
  "updated_by" UUID,
  CONSTRAINT "website_workspaces_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "website_workspaces_tenant_id_client_id_name_key"
  ON "website_workspaces"("tenant_id", "client_id", "name");
CREATE INDEX IF NOT EXISTS "website_workspaces_tenant_id_idx" ON "website_workspaces"("tenant_id");
CREATE INDEX IF NOT EXISTS "website_workspaces_tenant_id_client_id_idx" ON "website_workspaces"("tenant_id", "client_id");
CREATE INDEX IF NOT EXISTS "website_workspaces_tenant_id_project_id_idx" ON "website_workspaces"("tenant_id", "project_id");
CREATE INDEX IF NOT EXISTS "website_workspaces_tenant_id_status_idx" ON "website_workspaces"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "website_workspaces_tenant_id_deleted_at_idx" ON "website_workspaces"("tenant_id", "deleted_at");

DO $$ BEGIN
  ALTER TABLE "website_workspaces" ADD CONSTRAINT "website_workspaces_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "website_workspaces" ADD CONSTRAINT "website_workspaces_client_id_fkey"
    FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "website_workspaces" ADD CONSTRAINT "website_workspaces_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "website_workspaces" ADD CONSTRAINT "website_workspaces_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "website_workspaces" ADD CONSTRAINT "website_workspaces_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ DECLARE t text := 'website_workspaces';
BEGIN
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
  EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_tenant_isolation', t);
  EXECUTE format(
    'CREATE POLICY %I ON %I USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id()) WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id())',
    t || '_tenant_isolation', t
  );
END $$;
