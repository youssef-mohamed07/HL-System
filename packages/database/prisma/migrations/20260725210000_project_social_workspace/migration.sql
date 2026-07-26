-- Enums
CREATE TYPE "ProjectCraft" AS ENUM ('ACCOUNT', 'DESIGN', 'COPYWRITING', 'VIDEO', 'SOCIAL', 'ADS', 'DEVELOPMENT', 'OTHER');
CREATE TYPE "TaskKind" AS ENUM ('GENERAL', 'DESIGN', 'COPY', 'SOCIAL', 'ADS', 'VIDEO');
CREATE TYPE "DeliverableKind" AS ENUM ('DESIGN', 'IMAGE', 'COPY', 'VIDEO', 'DOCUMENT', 'CAROUSEL', 'OTHER');
CREATE TYPE "ProjectLinkType" AS ENUM ('CANVA', 'FIGMA', 'DRIVE', 'DROPBOX', 'NOTION', 'FRAME_IO', 'OTHER');
CREATE TYPE "SocialPlatform" AS ENUM ('INSTAGRAM', 'FACEBOOK', 'TIKTOK', 'LINKEDIN', 'X', 'YOUTUBE', 'SNAPCHAT', 'PINTEREST', 'OTHER');
CREATE TYPE "SocialPostStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'FAILED');
CREATE TYPE "ProjectAdStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'COMPLETED');

-- Project members craft
ALTER TABLE "project_members" ADD COLUMN IF NOT EXISTS "craft" "ProjectCraft" NOT NULL DEFAULT 'OTHER';

-- Tasks kind
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "kind" "TaskKind" NOT NULL DEFAULT 'GENERAL';

-- Deliverables creative fields
ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "kind" "DeliverableKind" NOT NULL DEFAULT 'DESIGN';
ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "asset_url" TEXT;
ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "canva_url" TEXT;
ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "copy_text" TEXT;
CREATE INDEX IF NOT EXISTS "deliverables_tenant_id_kind_idx" ON "deliverables"("tenant_id", "kind");

-- Project links (Canva etc.)
CREATE TABLE "project_links" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "type" "ProjectLinkType" NOT NULL DEFAULT 'CANVA',
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "project_links_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "project_links_tenant_id_idx" ON "project_links"("tenant_id");
CREATE INDEX "project_links_tenant_id_project_id_idx" ON "project_links"("tenant_id", "project_id");
CREATE INDEX "project_links_tenant_id_type_idx" ON "project_links"("tenant_id", "type");
CREATE INDEX "project_links_tenant_id_deleted_at_idx" ON "project_links"("tenant_id", "deleted_at");

ALTER TABLE "project_links" ADD CONSTRAINT "project_links_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_links" ADD CONSTRAINT "project_links_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_links" ADD CONSTRAINT "project_links_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "project_links" ADD CONSTRAINT "project_links_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Social posts
CREATE TABLE "social_posts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "deliverable_id" UUID,
    "assignee_id" UUID,
    "platform" "SocialPlatform" NOT NULL DEFAULT 'INSTAGRAM',
    "title" TEXT NOT NULL,
    "caption" TEXT,
    "copy_text" TEXT,
    "media_url" TEXT,
    "canva_url" TEXT,
    "status" "SocialPostStatus" NOT NULL DEFAULT 'DRAFT',
    "scheduled_at" TIMESTAMP(3),
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "social_posts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "social_posts_tenant_id_idx" ON "social_posts"("tenant_id");
CREATE INDEX "social_posts_tenant_id_project_id_idx" ON "social_posts"("tenant_id", "project_id");
CREATE INDEX "social_posts_tenant_id_platform_idx" ON "social_posts"("tenant_id", "platform");
CREATE INDEX "social_posts_tenant_id_status_idx" ON "social_posts"("tenant_id", "status");
CREATE INDEX "social_posts_tenant_id_scheduled_at_idx" ON "social_posts"("tenant_id", "scheduled_at");
CREATE INDEX "social_posts_tenant_id_deleted_at_idx" ON "social_posts"("tenant_id", "deleted_at");

ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_deliverable_id_fkey" FOREIGN KEY ("deliverable_id") REFERENCES "deliverables"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Ads
CREATE TABLE "project_ads" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "assignee_id" UUID,
    "name" TEXT NOT NULL,
    "platform" "SocialPlatform" NOT NULL DEFAULT 'INSTAGRAM',
    "objective" TEXT,
    "budget" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" "ProjectAdStatus" NOT NULL DEFAULT 'DRAFT',
    "start_at" TIMESTAMP(3),
    "end_at" TIMESTAMP(3),
    "creative_url" TEXT,
    "canva_url" TEXT,
    "copy_text" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "project_ads_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "project_ads_tenant_id_idx" ON "project_ads"("tenant_id");
CREATE INDEX "project_ads_tenant_id_project_id_idx" ON "project_ads"("tenant_id", "project_id");
CREATE INDEX "project_ads_tenant_id_status_idx" ON "project_ads"("tenant_id", "status");
CREATE INDEX "project_ads_tenant_id_deleted_at_idx" ON "project_ads"("tenant_id", "deleted_at");

ALTER TABLE "project_ads" ADD CONSTRAINT "project_ads_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_ads" ADD CONSTRAINT "project_ads_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_ads" ADD CONSTRAINT "project_ads_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "project_ads" ADD CONSTRAINT "project_ads_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "project_ads" ADD CONSTRAINT "project_ads_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS
ALTER TABLE "project_links" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_links" FORCE ROW LEVEL SECURITY;
CREATE POLICY project_links_tenant_isolation ON "project_links"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "social_posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "social_posts" FORCE ROW LEVEL SECURITY;
CREATE POLICY social_posts_tenant_isolation ON "social_posts"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "project_ads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_ads" FORCE ROW LEVEL SECURITY;
CREATE POLICY project_ads_tenant_isolation ON "project_ads"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());
