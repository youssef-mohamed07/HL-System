-- Phase 5: rich annotations (pin / draw / timestamp / PDF page)

DO $$ BEGIN
  CREATE TYPE "AnnotationKind" AS ENUM ('PIN', 'DRAW', 'TIMESTAMP', 'PAGE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "annotations" ADD COLUMN IF NOT EXISTS "kind" "AnnotationKind" NOT NULL DEFAULT 'PIN';
ALTER TABLE "annotations" ADD COLUMN IF NOT EXISTS "path_json" JSONB;
ALTER TABLE "annotations" ADD COLUMN IF NOT EXISTS "page_number" INTEGER;
ALTER TABLE "annotations" ADD COLUMN IF NOT EXISTS "color" TEXT DEFAULT '#E11D48';
ALTER TABLE "annotations" ADD COLUMN IF NOT EXISTS "resolved_at" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "annotations_tenant_id_version_id_idx" ON "annotations"("tenant_id", "version_id");
CREATE INDEX IF NOT EXISTS "annotations_tenant_id_kind_idx" ON "annotations"("tenant_id", "kind");

-- Infer kind from existing geometry when possible
UPDATE "annotations"
SET "kind" = 'TIMESTAMP'
WHERE "timestamp_sec" IS NOT NULL AND "x" IS NULL AND "y" IS NULL;

UPDATE "annotations"
SET "kind" = 'PIN'
WHERE ("x" IS NOT NULL OR "y" IS NOT NULL) AND "kind" = 'PIN';
