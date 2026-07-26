-- Phase 6: Social Media Studio

ALTER TYPE "SocialPlatform" ADD VALUE IF NOT EXISTS 'THREADS';

ALTER TABLE "social_posts" ADD COLUMN IF NOT EXISTS "campaign" TEXT;
ALTER TABLE "social_posts" ADD COLUMN IF NOT EXISTS "external_provider" TEXT;
ALTER TABLE "social_posts" ADD COLUMN IF NOT EXISTS "external_id" TEXT;

CREATE INDEX IF NOT EXISTS "social_posts_tenant_id_campaign_idx" ON "social_posts"("tenant_id", "campaign");
