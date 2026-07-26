-- Agency Management Platform schema expansion

-- Enums
CREATE TYPE "SocialPostStatus_new" AS ENUM ('IDEA', 'DRAFT', 'IN_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'FAILED');
ALTER TABLE "social_posts" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "social_posts" ALTER COLUMN "status" TYPE "SocialPostStatus_new" USING (
  CASE WHEN "status"::text = 'DRAFT' THEN 'DRAFT'::"SocialPostStatus_new"
       WHEN "status"::text = 'IN_REVIEW' THEN 'IN_REVIEW'::"SocialPostStatus_new"
       WHEN "status"::text = 'APPROVED' THEN 'APPROVED'::"SocialPostStatus_new"
       WHEN "status"::text = 'SCHEDULED' THEN 'SCHEDULED'::"SocialPostStatus_new"
       WHEN "status"::text = 'PUBLISHED' THEN 'PUBLISHED'::"SocialPostStatus_new"
       WHEN "status"::text = 'FAILED' THEN 'FAILED'::"SocialPostStatus_new"
       ELSE 'DRAFT'::"SocialPostStatus_new" END
);
DROP TYPE "SocialPostStatus";
ALTER TYPE "SocialPostStatus_new" RENAME TO "SocialPostStatus";
ALTER TABLE "social_posts" ALTER COLUMN "status" SET DEFAULT 'IDEA'::"SocialPostStatus";

CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'EMAIL');
CREATE TYPE "NotificationCadence" AS ENUM ('REALTIME', 'DAILY', 'WEEKLY');
CREATE TYPE "LeaveRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');
CREATE TYPE "CalendarEventType" AS ENUM ('TASK_DUE', 'MEETING', 'CONTENT', 'LEAVE', 'MILESTONE', 'CUSTOM');
CREATE TYPE "BriefStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'IN_REVIEW', 'ACCEPTED', 'REJECTED');
CREATE TYPE "ApprovalDecision" AS ENUM ('APPROVED', 'CHANGES_REQUESTED', 'REJECTED', 'SUBMITTED');
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'WAITING_ON_CLIENT', 'RESOLVED', 'CLOSED');
CREATE TYPE "TicketPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'SENT', 'PAID', 'OVERDUE', 'VOID');
CREATE TYPE "IntegrationProvider" AS ENUM ('GOOGLE_CALENDAR', 'OUTLOOK', 'META', 'TIKTOK', 'LINKEDIN', 'STRIPE', 'SLACK', 'WHATSAPP', 'QUICKBOOKS', 'PENNYLANE', 'ZOOM', 'GOOGLE_MEET', 'TEAMS');
CREATE TYPE "IntegrationStatus" AS ENUM ('DISCONNECTED', 'CONNECTED', 'ERROR');

-- Meetings
ALTER TABLE "crm_meetings" ADD COLUMN IF NOT EXISTS "project_id" UUID;
ALTER TABLE "crm_meetings" ADD COLUMN IF NOT EXISTS "conference_url" TEXT;
ALTER TABLE "crm_meetings" ADD COLUMN IF NOT EXISTS "conference_provider" TEXT;
CREATE INDEX IF NOT EXISTS "crm_meetings_tenant_id_project_id_idx" ON "crm_meetings"("tenant_id", "project_id");
DO $$ BEGIN
  ALTER TABLE "crm_meetings" ADD CONSTRAINT "crm_meetings_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Social posts
ALTER TABLE "social_posts" ADD COLUMN IF NOT EXISTS "hashtags" TEXT;

-- Tasks
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "parent_task_id" UUID;
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "tenant_service_id" UUID;
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "brief_id" UUID;
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "recurrence_rule" TEXT;
CREATE INDEX IF NOT EXISTS "tasks_tenant_id_parent_task_id_idx" ON "tasks"("tenant_id", "parent_task_id");
DO $$ BEGIN
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_parent_task_id_fkey" FOREIGN KEY ("parent_task_id") REFERENCES "tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "tasks" ADD CONSTRAINT "tasks_tenant_service_id_fkey" FOREIGN KEY ("tenant_service_id") REFERENCES "tenant_services"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Work comments
ALTER TABLE "work_comments" ALTER COLUMN "project_id" DROP NOT NULL;
ALTER TABLE "work_comments" ADD COLUMN IF NOT EXISTS "social_post_id" UUID;
ALTER TABLE "work_comments" ADD COLUMN IF NOT EXISTS "brief_id" UUID;
ALTER TABLE "work_comments" ADD COLUMN IF NOT EXISTS "parent_id" UUID;
ALTER TABLE "work_comments" ADD COLUMN IF NOT EXISTS "mentioned_user_ids" JSONB NOT NULL DEFAULT '[]';
CREATE INDEX IF NOT EXISTS "work_comments_tenant_id_social_post_id_created_at_idx" ON "work_comments"("tenant_id", "social_post_id", "created_at");
CREATE INDEX IF NOT EXISTS "work_comments_tenant_id_brief_id_created_at_idx" ON "work_comments"("tenant_id", "brief_id", "created_at");
DO $$ BEGIN
  ALTER TABLE "work_comments" ADD CONSTRAINT "work_comments_social_post_id_fkey" FOREIGN KEY ("social_post_id") REFERENCES "social_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "work_comments" ADD CONSTRAINT "work_comments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "work_comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Invoices expansion
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "project_id" UUID;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "currency" TEXT NOT NULL DEFAULT 'USD';
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "due_date" DATE;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "issued_at" TIMESTAMP(3);
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "paid_at" TIMESTAMP(3);
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "pdf_url" TEXT;
ALTER TABLE "invoices" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "invoices" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "invoices" ALTER COLUMN "status" TYPE "InvoiceStatus" USING (
  CASE UPPER("status"::text)
    WHEN 'DRAFT' THEN 'DRAFT'::"InvoiceStatus"
    WHEN 'SENT' THEN 'SENT'::"InvoiceStatus"
    WHEN 'PAID' THEN 'PAID'::"InvoiceStatus"
    WHEN 'OVERDUE' THEN 'OVERDUE'::"InvoiceStatus"
    WHEN 'VOID' THEN 'VOID'::"InvoiceStatus"
    ELSE 'DRAFT'::"InvoiceStatus"
  END
);
ALTER TABLE "invoices" ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"InvoiceStatus";
CREATE INDEX IF NOT EXISTS "invoices_tenant_id_status_idx" ON "invoices"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "invoices_tenant_id_deleted_at_idx" ON "invoices"("tenant_id", "deleted_at");
DO $$ BEGIN
  ALTER TABLE "invoices" ADD CONSTRAINT "invoices_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "invoice_line_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "invoice_id" UUID NOT NULL,
  "description" TEXT NOT NULL,
  "quantity" DECIMAL(14,2) NOT NULL DEFAULT 1,
  "unit_price" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "invoice_line_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "invoice_line_items_tenant_id_invoice_id_idx" ON "invoice_line_items"("tenant_id", "invoice_id");
DO $$ BEGIN
  ALTER TABLE "invoice_line_items" ADD CONSTRAINT "invoice_line_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "invoice_line_items" ADD CONSTRAINT "invoice_line_items_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Support tickets expansion
ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "project_id" UUID;
ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "task_id" UUID;
ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "assignee_id" UUID;
ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "category" TEXT;
ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "priority" "TicketPriority" NOT NULL DEFAULT 'MEDIUM';
ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "sla_due_at" TIMESTAMP(3);
ALTER TABLE "support_tickets" ADD COLUMN IF NOT EXISTS "escalated_at" TIMESTAMP(3);
ALTER TABLE "support_tickets" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "support_tickets" ALTER COLUMN "status" TYPE "TicketStatus" USING (
  CASE UPPER("status"::text)
    WHEN 'OPEN' THEN 'OPEN'::"TicketStatus"
    WHEN 'IN_PROGRESS' THEN 'IN_PROGRESS'::"TicketStatus"
    WHEN 'WAITING_ON_CLIENT' THEN 'WAITING_ON_CLIENT'::"TicketStatus"
    WHEN 'RESOLVED' THEN 'RESOLVED'::"TicketStatus"
    WHEN 'CLOSED' THEN 'CLOSED'::"TicketStatus"
    ELSE 'OPEN'::"TicketStatus"
  END
);
ALTER TABLE "support_tickets" ALTER COLUMN "status" SET DEFAULT 'OPEN'::"TicketStatus";
CREATE INDEX IF NOT EXISTS "support_tickets_tenant_id_status_idx" ON "support_tickets"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "support_tickets_tenant_id_assignee_id_idx" ON "support_tickets"("tenant_id", "assignee_id");
CREATE INDEX IF NOT EXISTS "support_tickets_tenant_id_sla_due_at_idx" ON "support_tickets"("tenant_id", "sla_due_at");
CREATE INDEX IF NOT EXISTS "support_tickets_tenant_id_deleted_at_idx" ON "support_tickets"("tenant_id", "deleted_at");
DO $$ BEGIN
  ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Core new tables
CREATE TABLE IF NOT EXISTS "notifications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT,
  "link_url" TEXT,
  "resource" TEXT,
  "resource_id" UUID,
  "read_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "notifications_tenant_id_user_id_created_at_idx" ON "notifications"("tenant_id", "user_id", "created_at");
CREATE INDEX IF NOT EXISTS "notifications_tenant_id_user_id_read_at_idx" ON "notifications"("tenant_id", "user_id", "read_at");
DO $$ BEGIN ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "notification_preferences" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "channel" "NotificationChannel" NOT NULL DEFAULT 'IN_APP',
  "cadence" "NotificationCadence" NOT NULL DEFAULT 'REALTIME',
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "notification_preferences_tenant_id_user_id_channel_key" ON "notification_preferences"("tenant_id", "user_id", "channel");
CREATE INDEX IF NOT EXISTS "notification_preferences_tenant_id_user_id_idx" ON "notification_preferences"("tenant_id", "user_id");
DO $$ BEGIN ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "task_checklist_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "done" BOOLEAN NOT NULL DEFAULT false,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "task_checklist_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "task_checklist_items_tenant_id_task_id_idx" ON "task_checklist_items"("tenant_id", "task_id");
DO $$ BEGIN ALTER TABLE "task_checklist_items" ADD CONSTRAINT "task_checklist_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "task_checklist_items" ADD CONSTRAINT "task_checklist_items_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "task_dependencies" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "from_task_id" UUID NOT NULL,
  "to_task_id" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "task_dependencies_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "task_dependencies_tenant_id_from_task_id_to_task_id_key" ON "task_dependencies"("tenant_id", "from_task_id", "to_task_id");
CREATE INDEX IF NOT EXISTS "task_dependencies_tenant_id_to_task_id_idx" ON "task_dependencies"("tenant_id", "to_task_id");
DO $$ BEGIN ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_from_task_id_fkey" FOREIGN KEY ("from_task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_to_task_id_fkey" FOREIGN KEY ("to_task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "time_entries" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "task_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "minutes" INTEGER NOT NULL DEFAULT 0,
  "note" TEXT,
  "worked_at" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "time_entries_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "time_entries_tenant_id_task_id_idx" ON "time_entries"("tenant_id", "task_id");
CREATE INDEX IF NOT EXISTS "time_entries_tenant_id_user_id_idx" ON "time_entries"("tenant_id", "user_id");
DO $$ BEGIN ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "leave_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "starts_at" DATE NOT NULL,
  "ends_at" DATE NOT NULL,
  "reason" TEXT,
  "status" "LeaveRequestStatus" NOT NULL DEFAULT 'PENDING',
  "reviewed_by" UUID,
  "reviewed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "leave_requests_tenant_id_user_id_idx" ON "leave_requests"("tenant_id", "user_id");
CREATE INDEX IF NOT EXISTS "leave_requests_tenant_id_status_idx" ON "leave_requests"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "leave_requests_tenant_id_starts_at_ends_at_idx" ON "leave_requests"("tenant_id", "starts_at", "ends_at");
DO $$ BEGIN ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "calendar_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "owner_id" UUID,
  "client_id" UUID,
  "type" "CalendarEventType" NOT NULL DEFAULT 'CUSTOM',
  "title" TEXT NOT NULL,
  "starts_at" TIMESTAMP(3) NOT NULL,
  "ends_at" TIMESTAMP(3),
  "all_day" BOOLEAN NOT NULL DEFAULT false,
  "source_type" TEXT,
  "source_id" UUID,
  "external_id" TEXT,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "calendar_events_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "calendar_events_tenant_id_starts_at_idx" ON "calendar_events"("tenant_id", "starts_at");
CREATE INDEX IF NOT EXISTS "calendar_events_tenant_id_owner_id_idx" ON "calendar_events"("tenant_id", "owner_id");
CREATE INDEX IF NOT EXISTS "calendar_events_tenant_id_client_id_idx" ON "calendar_events"("tenant_id", "client_id");
CREATE INDEX IF NOT EXISTS "calendar_events_tenant_id_source_type_source_id_idx" ON "calendar_events"("tenant_id", "source_type", "source_id");
DO $$ BEGIN ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "brief_templates" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "service_key" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "schema_json" JSONB NOT NULL DEFAULT '{}',
  "task_blueprint" JSONB NOT NULL DEFAULT '[]',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "brief_templates_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "brief_templates_tenant_id_service_key_idx" ON "brief_templates"("tenant_id", "service_key");
DO $$ BEGIN ALTER TABLE "brief_templates" ADD CONSTRAINT "brief_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "briefs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "client_id" UUID NOT NULL,
  "project_id" UUID,
  "template_id" UUID,
  "tenant_service_id" UUID,
  "assignee_id" UUID,
  "title" TEXT NOT NULL,
  "service_key" TEXT NOT NULL,
  "status" "BriefStatus" NOT NULL DEFAULT 'DRAFT',
  "payload" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "deleted_at" TIMESTAMP(3),
  "created_by" UUID,
  CONSTRAINT "briefs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "briefs_tenant_id_client_id_idx" ON "briefs"("tenant_id", "client_id");
CREATE INDEX IF NOT EXISTS "briefs_tenant_id_status_idx" ON "briefs"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "briefs_tenant_id_deleted_at_idx" ON "briefs"("tenant_id", "deleted_at");
DO $$ BEGIN ALTER TABLE "briefs" ADD CONSTRAINT "briefs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "briefs" ADD CONSTRAINT "briefs_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "briefs" ADD CONSTRAINT "briefs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "briefs" ADD CONSTRAINT "briefs_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "brief_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "briefs" ADD CONSTRAINT "briefs_tenant_service_id_fkey" FOREIGN KEY ("tenant_service_id") REFERENCES "tenant_services"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "briefs" ADD CONSTRAINT "briefs_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "briefs" ADD CONSTRAINT "briefs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN ALTER TABLE "tasks" ADD CONSTRAINT "tasks_brief_id_fkey" FOREIGN KEY ("brief_id") REFERENCES "briefs"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "work_comments" ADD CONSTRAINT "work_comments_brief_id_fkey" FOREIGN KEY ("brief_id") REFERENCES "briefs"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "deliverable_versions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "deliverable_id" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "asset_url" TEXT,
  "change_notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_by" UUID,
  CONSTRAINT "deliverable_versions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "deliverable_versions_tenant_id_deliverable_id_version_key" ON "deliverable_versions"("tenant_id", "deliverable_id", "version");
CREATE INDEX IF NOT EXISTS "deliverable_versions_tenant_id_deliverable_id_idx" ON "deliverable_versions"("tenant_id", "deliverable_id");
DO $$ BEGIN ALTER TABLE "deliverable_versions" ADD CONSTRAINT "deliverable_versions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "deliverable_versions" ADD CONSTRAINT "deliverable_versions_deliverable_id_fkey" FOREIGN KEY ("deliverable_id") REFERENCES "deliverables"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "approval_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "actor_id" UUID NOT NULL,
  "decision" "ApprovalDecision" NOT NULL,
  "note" TEXT,
  "deliverable_id" UUID,
  "social_post_id" UUID,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "approval_events_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "approval_events_tenant_id_deliverable_id_idx" ON "approval_events"("tenant_id", "deliverable_id");
CREATE INDEX IF NOT EXISTS "approval_events_tenant_id_social_post_id_idx" ON "approval_events"("tenant_id", "social_post_id");
CREATE INDEX IF NOT EXISTS "approval_events_tenant_id_created_at_idx" ON "approval_events"("tenant_id", "created_at");
DO $$ BEGIN ALTER TABLE "approval_events" ADD CONSTRAINT "approval_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "approval_events" ADD CONSTRAINT "approval_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "approval_events" ADD CONSTRAINT "approval_events_deliverable_id_fkey" FOREIGN KEY ("deliverable_id") REFERENCES "deliverables"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "approval_events" ADD CONSTRAINT "approval_events_social_post_id_fkey" FOREIGN KEY ("social_post_id") REFERENCES "social_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "annotations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "deliverable_id" UUID NOT NULL,
  "version_id" UUID,
  "author_id" UUID NOT NULL,
  "body" TEXT NOT NULL,
  "x" DOUBLE PRECISION,
  "y" DOUBLE PRECISION,
  "timestamp_sec" DOUBLE PRECISION,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "annotations_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "annotations_tenant_id_deliverable_id_idx" ON "annotations"("tenant_id", "deliverable_id");
DO $$ BEGIN ALTER TABLE "annotations" ADD CONSTRAINT "annotations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "annotations" ADD CONSTRAINT "annotations_deliverable_id_fkey" FOREIGN KEY ("deliverable_id") REFERENCES "deliverables"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "annotations" ADD CONSTRAINT "annotations_version_id_fkey" FOREIGN KEY ("version_id") REFERENCES "deliverable_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "annotations" ADD CONSTRAINT "annotations_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "conversations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "client_id" UUID NOT NULL,
  "staff_user_id" UUID,
  "subject" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "conversations_tenant_id_client_id_idx" ON "conversations"("tenant_id", "client_id");
DO $$ BEGIN ALTER TABLE "conversations" ADD CONSTRAINT "conversations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "conversations" ADD CONSTRAINT "conversations_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "conversations" ADD CONSTRAINT "conversations_staff_user_id_fkey" FOREIGN KEY ("staff_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "messages" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "conversation_id" UUID NOT NULL,
  "sender_id" UUID NOT NULL,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMP(3),
  CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "messages_tenant_id_conversation_id_created_at_idx" ON "messages"("tenant_id", "conversation_id", "created_at");
DO $$ BEGIN ALTER TABLE "messages" ADD CONSTRAINT "messages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "tenant_integrations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "provider" "IntegrationProvider" NOT NULL,
  "status" "IntegrationStatus" NOT NULL DEFAULT 'DISCONNECTED',
  "credentials" JSONB NOT NULL DEFAULT '{}',
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "connected_at" TIMESTAMP(3),
  "last_sync_at" TIMESTAMP(3),
  "last_error" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "tenant_integrations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "tenant_integrations_tenant_id_provider_key" ON "tenant_integrations"("tenant_id", "provider");
CREATE INDEX IF NOT EXISTS "tenant_integrations_tenant_id_idx" ON "tenant_integrations"("tenant_id");
DO $$ BEGIN ALTER TABLE "tenant_integrations" ADD CONSTRAINT "tenant_integrations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "report_schedules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "client_id" UUID,
  "name" TEXT NOT NULL,
  "cron" TEXT NOT NULL DEFAULT '0 9 * * 1',
  "report_type" TEXT NOT NULL,
  "recipients" JSONB NOT NULL DEFAULT '[]',
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "deleted_at" TIMESTAMP(3),
  "created_by" UUID,
  CONSTRAINT "report_schedules_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "report_schedules_tenant_id_idx" ON "report_schedules"("tenant_id");
DO $$ BEGIN ALTER TABLE "report_schedules" ADD CONSTRAINT "report_schedules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_schedules" ADD CONSTRAINT "report_schedules_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "report_schedules" ADD CONSTRAINT "report_schedules_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "generated_reports" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "schedule_id" UUID,
  "client_id" UUID,
  "report_type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "payload" JSONB NOT NULL DEFAULT '{}',
  "file_url" TEXT,
  "format" TEXT NOT NULL DEFAULT 'JSON',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "generated_reports_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "generated_reports_tenant_id_created_at_idx" ON "generated_reports"("tenant_id", "created_at");
CREATE INDEX IF NOT EXISTS "generated_reports_tenant_id_client_id_idx" ON "generated_reports"("tenant_id", "client_id");
DO $$ BEGIN ALTER TABLE "generated_reports" ADD CONSTRAINT "generated_reports_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "generated_reports" ADD CONSTRAINT "generated_reports_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "report_schedules"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "generated_reports" ADD CONSTRAINT "generated_reports_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- RLS policies
DO $$ DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'notifications','notification_preferences','task_checklist_items','task_dependencies','time_entries',
    'leave_requests','calendar_events','brief_templates','briefs','deliverable_versions','approval_events',
    'annotations','conversations','messages','tenant_integrations','report_schedules','generated_reports',
    'invoice_line_items'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_tenant_isolation', t);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id()) WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id())',
      t || '_tenant_isolation', t
    );
  END LOOP;
END $$;
