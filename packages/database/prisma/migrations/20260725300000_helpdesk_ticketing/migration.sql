-- Phase 7: Help Desk ticketing workflow + events

ALTER TYPE "TicketStatus" ADD VALUE IF NOT EXISTS 'ASSIGNED';
ALTER TYPE "TicketPriority" ADD VALUE IF NOT EXISTS 'CRITICAL';

DO $$ BEGIN
  CREATE TYPE "TicketCategory" AS ENUM ('BUG', 'REVISION', 'BILLING', 'URGENT', 'GENERAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Migrate free-text category → enum (temp column)
ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "category_enum" "TicketCategory";

UPDATE "support_tickets"
SET "category_enum" = CASE
  WHEN upper(coalesce("category", '')) IN ('BUG') THEN 'BUG'::"TicketCategory"
  WHEN upper(coalesce("category", '')) IN ('REVISION', 'REVISIONS') THEN 'REVISION'::"TicketCategory"
  WHEN upper(coalesce("category", '')) IN ('BILLING') THEN 'BILLING'::"TicketCategory"
  WHEN upper(coalesce("category", '')) IN ('URGENT') THEN 'URGENT'::"TicketCategory"
  ELSE 'GENERAL'::"TicketCategory"
END
WHERE "category_enum" IS NULL;

ALTER TABLE "support_tickets" DROP COLUMN IF EXISTS "category";
ALTER TABLE "support_tickets" RENAME COLUMN "category_enum" TO "category";
ALTER TABLE "support_tickets" ALTER COLUMN "category" SET DEFAULT 'GENERAL'::"TicketCategory";
ALTER TABLE "support_tickets" ALTER COLUMN "category" SET NOT NULL;

ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "assigned_at" TIMESTAMP(3);
ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "first_response_at" TIMESTAMP(3);
ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "resolved_at" TIMESTAMP(3);
ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "closed_at" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "support_tickets_tenant_id_category_idx" ON "support_tickets"("tenant_id", "category");
CREATE INDEX IF NOT EXISTS "support_tickets_tenant_id_priority_idx" ON "support_tickets"("tenant_id", "priority");

DO $$ BEGIN
  ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_created_by_fkey"
    FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "ticket_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "ticket_id" UUID NOT NULL,
  "actor_id" UUID,
  "action" TEXT NOT NULL,
  "from_status" TEXT,
  "to_status" TEXT,
  "note" TEXT,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ticket_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ticket_events_tenant_id_ticket_id_created_at_idx"
  ON "ticket_events"("tenant_id", "ticket_id", "created_at");

DO $$ BEGIN
  ALTER TABLE "ticket_events" ADD CONSTRAINT "ticket_events_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "ticket_events" ADD CONSTRAINT "ticket_events_ticket_id_fkey"
    FOREIGN KEY ("ticket_id") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "ticket_events" ADD CONSTRAINT "ticket_events_actor_id_fkey"
    FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
