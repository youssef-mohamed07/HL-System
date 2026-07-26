-- Brief Management: review metadata + custom field entity support

ALTER TYPE "CustomFieldEntityType" ADD VALUE IF NOT EXISTS 'BRIEF';

ALTER TABLE "briefs" ADD COLUMN IF NOT EXISTS "review_note" TEXT;
ALTER TABLE "briefs" ADD COLUMN IF NOT EXISTS "reviewed_at" TIMESTAMP(3);
ALTER TABLE "briefs" ADD COLUMN IF NOT EXISTS "reviewed_by" UUID;

DO $$ BEGIN
  ALTER TABLE "briefs"
    ADD CONSTRAINT "briefs_reviewed_by_fkey"
    FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
