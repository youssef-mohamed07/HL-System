-- Phase 4: multi-stage approval workflow

ALTER TYPE "DeliverableStatus" ADD VALUE IF NOT EXISTS 'PUBLISHED';
ALTER TYPE "DeliverableStatus" ADD VALUE IF NOT EXISTS 'ARCHIVED';
ALTER TYPE "SocialPostStatus" ADD VALUE IF NOT EXISTS 'ARCHIVED';
ALTER TYPE "ApprovalDecision" ADD VALUE IF NOT EXISTS 'ADVANCED';
ALTER TYPE "ApprovalDecision" ADD VALUE IF NOT EXISTS 'PUBLISHED';
ALTER TYPE "ApprovalDecision" ADD VALUE IF NOT EXISTS 'ARCHIVED';

DO $$ BEGIN
  CREATE TYPE "ApprovalStage" AS ENUM (
    'DRAFT',
    'INTERNAL_REVIEW',
    'CREATIVE_DIRECTOR_REVIEW',
    'MANAGER_REVIEW',
    'CLIENT_REVIEW',
    'APPROVED',
    'PUBLISHED',
    'ARCHIVED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "approval_stage" "ApprovalStage" NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "published_at" TIMESTAMP(3);
ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "deliverables_tenant_id_approval_stage_idx" ON "deliverables"("tenant_id", "approval_stage");

ALTER TABLE "social_posts" ADD COLUMN IF NOT EXISTS "approval_stage" "ApprovalStage" NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "social_posts" ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "social_posts_tenant_id_approval_stage_idx" ON "social_posts"("tenant_id", "approval_stage");

ALTER TABLE "approval_events" ADD COLUMN IF NOT EXISTS "from_stage" "ApprovalStage";
ALTER TABLE "approval_events" ADD COLUMN IF NOT EXISTS "to_stage" "ApprovalStage";
ALTER TABLE "approval_events" ADD COLUMN IF NOT EXISTS "from_status" TEXT;
ALTER TABLE "approval_events" ADD COLUMN IF NOT EXISTS "to_status" TEXT;
CREATE INDEX IF NOT EXISTS "approval_events_tenant_id_to_stage_idx" ON "approval_events"("tenant_id", "to_stage");

-- Backfill stages from legacy statuses
UPDATE "deliverables" SET "approval_stage" = 'INTERNAL_REVIEW'
  WHERE "status" IN ('SUBMITTED', 'IN_REVIEW') AND "approval_stage" = 'DRAFT';
UPDATE "deliverables" SET "approval_stage" = 'APPROVED'
  WHERE "status" = 'APPROVED' AND "approval_stage" = 'DRAFT';
UPDATE "deliverables" SET "approval_stage" = 'DRAFT'
  WHERE "status" IN ('DRAFT', 'IN_PROGRESS', 'CHANGES_REQUESTED');

UPDATE "social_posts" SET "approval_stage" = 'INTERNAL_REVIEW'
  WHERE "status" = 'IN_REVIEW' AND "approval_stage" = 'DRAFT';
UPDATE "social_posts" SET "approval_stage" = 'APPROVED'
  WHERE "status" IN ('APPROVED', 'SCHEDULED') AND "approval_stage" = 'DRAFT';
UPDATE "social_posts" SET "approval_stage" = 'PUBLISHED'
  WHERE "status" = 'PUBLISHED';
