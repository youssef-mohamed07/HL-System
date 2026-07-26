-- Phase 8: Notification Center channels, digests, topic prefs

ALTER TYPE "NotificationChannel" ADD VALUE IF NOT EXISTS 'SLACK';
ALTER TYPE "NotificationChannel" ADD VALUE IF NOT EXISTS 'WHATSAPP';

ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "channel" "NotificationChannel" NOT NULL DEFAULT 'IN_APP';
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "digest_id" UUID;
CREATE INDEX IF NOT EXISTS "notifications_tenant_id_user_id_type_idx" ON "notifications"("tenant_id", "user_id", "type");
CREATE INDEX IF NOT EXISTS "notifications_tenant_id_digest_id_idx" ON "notifications"("tenant_id", "digest_id");

ALTER TABLE "notification_preferences" ADD COLUMN IF NOT EXISTS "topics" JSONB NOT NULL DEFAULT '{}';

CREATE TABLE IF NOT EXISTS "notification_digests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "cadence" "NotificationCadence" NOT NULL,
  "channel" "NotificationChannel" NOT NULL DEFAULT 'EMAIL',
  "period_start" TIMESTAMP(3) NOT NULL,
  "period_end" TIMESTAMP(3) NOT NULL,
  "title" TEXT NOT NULL,
  "summary_json" JSONB NOT NULL DEFAULT '{}',
  "item_count" INTEGER NOT NULL DEFAULT 0,
  "sent_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "notification_digests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "notification_digests_tenant_id_user_id_created_at_idx"
  ON "notification_digests"("tenant_id", "user_id", "created_at");
CREATE INDEX IF NOT EXISTS "notification_digests_tenant_id_cadence_period_end_idx"
  ON "notification_digests"("tenant_id", "cadence", "period_end");

DO $$ BEGIN
  ALTER TABLE "notification_digests" ADD CONSTRAINT "notification_digests_tenant_id_fkey"
    FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "notification_digests" ADD CONSTRAINT "notification_digests_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_digest_id_fkey"
    FOREIGN KEY ("digest_id") REFERENCES "notification_digests"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
