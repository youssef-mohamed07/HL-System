-- Unified Calendar: extend event types + project/team/external sync fields

ALTER TYPE "CalendarEventType" ADD VALUE IF NOT EXISTS 'DELIVERABLE';
ALTER TYPE "CalendarEventType" ADD VALUE IF NOT EXISTS 'DEADLINE';

ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "project_id" UUID;
ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "team_id" UUID;
ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "external_provider" TEXT;

CREATE INDEX IF NOT EXISTS "calendar_events_tenant_id_project_id_idx" ON "calendar_events"("tenant_id", "project_id");
CREATE INDEX IF NOT EXISTS "calendar_events_tenant_id_team_id_idx" ON "calendar_events"("tenant_id", "team_id");
CREATE INDEX IF NOT EXISTS "calendar_events_tenant_id_external_provider_external_id_idx" ON "calendar_events"("tenant_id", "external_provider", "external_id");

DO $$ BEGIN
  ALTER TABLE "calendar_events"
    ADD CONSTRAINT "calendar_events_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "calendar_events"
    ADD CONSTRAINT "calendar_events_team_id_fkey"
    FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
