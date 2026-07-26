-- Phase 3 CRM enums
CREATE TYPE "CrmClientStatus" AS ENUM ('LEAD', 'QUALIFIED', 'PROPOSAL_SENT', 'NEGOTIATION', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'LOST', 'ARCHIVED');
CREATE TYPE "CrmPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
CREATE TYPE "CrmActivityType" AS ENUM ('CALL', 'EMAIL', 'MEETING', 'WHATSAPP', 'NOTE', 'STATUS_CHANGE', 'FILE_UPLOAD', 'CONTRACT_SIGNED', 'OTHER');
CREATE TYPE "CrmContractStatus" AS ENUM ('DRAFT', 'SENT', 'SIGNED', 'ACTIVE', 'EXPIRED', 'CANCELLED');
CREATE TYPE "CrmMeetingOutcome" AS ENUM ('SCHEDULED', 'COMPLETED', 'NO_SHOW', 'RESCHEDULED', 'CANCELLED');
CREATE TYPE "CrmFileFolder" AS ENUM ('CONTRACTS', 'BRAND_ASSETS', 'IDENTITY', 'BRIEFS', 'INVOICES', 'OTHER');

-- Extend polymorphic entity enums for CRM
ALTER TYPE "TaggableEntityType" ADD VALUE IF NOT EXISTS 'CLIENT';
ALTER TYPE "TaggableEntityType" ADD VALUE IF NOT EXISTS 'COMPANY';
ALTER TYPE "TaggableEntityType" ADD VALUE IF NOT EXISTS 'DEAL';
ALTER TYPE "LabelableEntityType" ADD VALUE IF NOT EXISTS 'CLIENT';
ALTER TYPE "LabelableEntityType" ADD VALUE IF NOT EXISTS 'COMPANY';
ALTER TYPE "LabelableEntityType" ADD VALUE IF NOT EXISTS 'DEAL';
ALTER TYPE "CustomFieldEntityType" ADD VALUE IF NOT EXISTS 'CLIENT';
ALTER TYPE "CustomFieldEntityType" ADD VALUE IF NOT EXISTS 'COMPANY';
ALTER TYPE "CustomFieldEntityType" ADD VALUE IF NOT EXISTS 'DEAL';

-- Companies
CREATE TABLE "crm_companies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "website" TEXT,
    "industry" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "country" TEXT,
    "city" TEXT,
    "address" TEXT,
    "tax_number" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "crm_companies_pkey" PRIMARY KEY ("id")
);

-- Clients
CREATE TABLE "crm_clients" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "company_name" TEXT,
    "company_id" UUID,
    "logo_url" TEXT,
    "industry" TEXT,
    "website" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "mobile" TEXT,
    "country" TEXT,
    "city" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "tax_number" TEXT,
    "commercial_registration" TEXT,
    "address" TEXT,
    "status" "CrmClientStatus" NOT NULL DEFAULT 'LEAD',
    "priority" "CrmPriority" NOT NULL DEFAULT 'MEDIUM',
    "source" TEXT,
    "account_manager_id" UUID,
    "business_unit_id" UUID,
    "tenant_service_id" UUID,
    "notes" TEXT,
    "workspace_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "crm_clients_pkey" PRIMARY KEY ("id")
);

-- Contacts
CREATE TABLE "crm_contacts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "job_title" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "whatsapp" TEXT,
    "linkedin" TEXT,
    "birthday" DATE,
    "notes" TEXT,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "crm_contacts_pkey" PRIMARY KEY ("id")
);

-- Pipeline stages
CREATE TABLE "crm_pipeline_stages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "probability" INTEGER NOT NULL DEFAULT 0,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "color" TEXT NOT NULL DEFAULT '#0F766E',
    "is_won" BOOLEAN NOT NULL DEFAULT false,
    "is_lost" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "crm_pipeline_stages_pkey" PRIMARY KEY ("id")
);

-- Deals
CREATE TABLE "crm_deals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "stage_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "probability" INTEGER NOT NULL DEFAULT 0,
    "expected_close_date" DATE,
    "owner_id" UUID,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "crm_deals_pkey" PRIMARY KEY ("id")
);

-- Activities
CREATE TABLE "crm_activities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "deal_id" UUID,
    "type" "CrmActivityType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "occurred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "crm_activities_pkey" PRIMARY KEY ("id")
);

-- Meetings
CREATE TABLE "crm_meetings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "duration_min" INTEGER NOT NULL DEFAULT 30,
    "notes" TEXT,
    "follow_up_at" TIMESTAMP(3),
    "outcome" "CrmMeetingOutcome" NOT NULL DEFAULT 'SCHEDULED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "crm_meetings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "crm_meeting_attendees" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "meeting_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "crm_meeting_attendees_pkey" PRIMARY KEY ("id")
);

-- Notes
CREATE TABLE "crm_notes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "title" TEXT,
    "body" TEXT NOT NULL,
    "is_pinned" BOOLEAN NOT NULL DEFAULT false,
    "mentions" JSONB NOT NULL DEFAULT '[]',
    "attachments" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "crm_notes_pkey" PRIMARY KEY ("id")
);

-- Files
CREATE TABLE "crm_client_folders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "key" "CrmFileFolder" NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "crm_client_folders_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "crm_client_files" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "folder_id" UUID,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" BIGINT NOT NULL DEFAULT 0,
    "object_key" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "parent_file_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "crm_client_files_pkey" PRIMARY KEY ("id")
);

-- Contracts
CREATE TABLE "crm_contracts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "contract_number" TEXT NOT NULL,
    "title" TEXT,
    "start_date" DATE,
    "end_date" DATE,
    "renewal_date" DATE,
    "status" "CrmContractStatus" NOT NULL DEFAULT 'DRAFT',
    "signed_file_key" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "crm_contracts_pkey" PRIMARY KEY ("id")
);

-- Phase 4+ relationship scaffolds (tables only; no CRM APIs)
CREATE TABLE "projects" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "tasks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'TODO',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "deliverables" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "deliverables_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "number" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "support_tickets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "subject" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id")
);

-- Unique constraints
CREATE UNIQUE INDEX "crm_pipeline_stages_tenant_id_key_key" ON "crm_pipeline_stages"("tenant_id", "key");
CREATE UNIQUE INDEX "crm_meeting_attendees_meeting_id_user_id_key" ON "crm_meeting_attendees"("meeting_id", "user_id");
CREATE UNIQUE INDEX "crm_client_folders_tenant_id_client_id_key_key" ON "crm_client_folders"("tenant_id", "client_id", "key");
CREATE UNIQUE INDEX "crm_contracts_tenant_id_contract_number_key" ON "crm_contracts"("tenant_id", "contract_number");
CREATE UNIQUE INDEX "invoices_tenant_id_number_key" ON "invoices"("tenant_id", "number");

-- Indexes
CREATE INDEX "crm_companies_tenant_id_idx" ON "crm_companies"("tenant_id");
CREATE INDEX "crm_companies_tenant_id_name_idx" ON "crm_companies"("tenant_id", "name");
CREATE INDEX "crm_companies_tenant_id_deleted_at_idx" ON "crm_companies"("tenant_id", "deleted_at");

CREATE INDEX "crm_clients_tenant_id_idx" ON "crm_clients"("tenant_id");
CREATE INDEX "crm_clients_tenant_id_status_idx" ON "crm_clients"("tenant_id", "status");
CREATE INDEX "crm_clients_tenant_id_priority_idx" ON "crm_clients"("tenant_id", "priority");
CREATE INDEX "crm_clients_tenant_id_account_manager_id_idx" ON "crm_clients"("tenant_id", "account_manager_id");
CREATE INDEX "crm_clients_tenant_id_name_idx" ON "crm_clients"("tenant_id", "name");
CREATE INDEX "crm_clients_tenant_id_deleted_at_idx" ON "crm_clients"("tenant_id", "deleted_at");
CREATE INDEX "crm_clients_tenant_id_email_idx" ON "crm_clients"("tenant_id", "email");

CREATE INDEX "crm_contacts_tenant_id_idx" ON "crm_contacts"("tenant_id");
CREATE INDEX "crm_contacts_tenant_id_client_id_idx" ON "crm_contacts"("tenant_id", "client_id");
CREATE INDEX "crm_contacts_tenant_id_deleted_at_idx" ON "crm_contacts"("tenant_id", "deleted_at");

CREATE INDEX "crm_pipeline_stages_tenant_id_idx" ON "crm_pipeline_stages"("tenant_id");
CREATE INDEX "crm_pipeline_stages_tenant_id_sort_order_idx" ON "crm_pipeline_stages"("tenant_id", "sort_order");

CREATE INDEX "crm_deals_tenant_id_idx" ON "crm_deals"("tenant_id");
CREATE INDEX "crm_deals_tenant_id_stage_id_idx" ON "crm_deals"("tenant_id", "stage_id");
CREATE INDEX "crm_deals_tenant_id_client_id_idx" ON "crm_deals"("tenant_id", "client_id");
CREATE INDEX "crm_deals_tenant_id_deleted_at_idx" ON "crm_deals"("tenant_id", "deleted_at");

CREATE INDEX "crm_activities_tenant_id_idx" ON "crm_activities"("tenant_id");
CREATE INDEX "crm_activities_tenant_id_client_id_occurred_at_idx" ON "crm_activities"("tenant_id", "client_id", "occurred_at");
CREATE INDEX "crm_activities_tenant_id_type_idx" ON "crm_activities"("tenant_id", "type");
CREATE INDEX "crm_activities_tenant_id_deleted_at_idx" ON "crm_activities"("tenant_id", "deleted_at");

CREATE INDEX "crm_meetings_tenant_id_idx" ON "crm_meetings"("tenant_id");
CREATE INDEX "crm_meetings_tenant_id_client_id_idx" ON "crm_meetings"("tenant_id", "client_id");
CREATE INDEX "crm_meetings_tenant_id_starts_at_idx" ON "crm_meetings"("tenant_id", "starts_at");
CREATE INDEX "crm_meetings_tenant_id_deleted_at_idx" ON "crm_meetings"("tenant_id", "deleted_at");
CREATE INDEX "crm_meeting_attendees_tenant_id_idx" ON "crm_meeting_attendees"("tenant_id");

CREATE INDEX "crm_notes_tenant_id_idx" ON "crm_notes"("tenant_id");
CREATE INDEX "crm_notes_tenant_id_client_id_idx" ON "crm_notes"("tenant_id", "client_id");
CREATE INDEX "crm_notes_tenant_id_is_pinned_idx" ON "crm_notes"("tenant_id", "is_pinned");
CREATE INDEX "crm_notes_tenant_id_deleted_at_idx" ON "crm_notes"("tenant_id", "deleted_at");

CREATE INDEX "crm_client_folders_tenant_id_client_id_idx" ON "crm_client_folders"("tenant_id", "client_id");
CREATE INDEX "crm_client_files_tenant_id_idx" ON "crm_client_files"("tenant_id");
CREATE INDEX "crm_client_files_tenant_id_client_id_idx" ON "crm_client_files"("tenant_id", "client_id");
CREATE INDEX "crm_client_files_tenant_id_folder_id_idx" ON "crm_client_files"("tenant_id", "folder_id");
CREATE INDEX "crm_client_files_tenant_id_deleted_at_idx" ON "crm_client_files"("tenant_id", "deleted_at");

CREATE INDEX "crm_contracts_tenant_id_idx" ON "crm_contracts"("tenant_id");
CREATE INDEX "crm_contracts_tenant_id_client_id_idx" ON "crm_contracts"("tenant_id", "client_id");
CREATE INDEX "crm_contracts_tenant_id_status_idx" ON "crm_contracts"("tenant_id", "status");
CREATE INDEX "crm_contracts_tenant_id_deleted_at_idx" ON "crm_contracts"("tenant_id", "deleted_at");

CREATE INDEX "projects_tenant_id_idx" ON "projects"("tenant_id");
CREATE INDEX "projects_tenant_id_client_id_idx" ON "projects"("tenant_id", "client_id");
CREATE INDEX "tasks_tenant_id_idx" ON "tasks"("tenant_id");
CREATE INDEX "tasks_tenant_id_project_id_idx" ON "tasks"("tenant_id", "project_id");
CREATE INDEX "deliverables_tenant_id_idx" ON "deliverables"("tenant_id");
CREATE INDEX "deliverables_tenant_id_project_id_idx" ON "deliverables"("tenant_id", "project_id");
CREATE INDEX "invoices_tenant_id_client_id_idx" ON "invoices"("tenant_id", "client_id");
CREATE INDEX "support_tickets_tenant_id_client_id_idx" ON "support_tickets"("tenant_id", "client_id");

-- Foreign keys
ALTER TABLE "crm_companies" ADD CONSTRAINT "crm_companies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_companies" ADD CONSTRAINT "crm_companies_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_companies" ADD CONSTRAINT "crm_companies_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "crm_clients" ADD CONSTRAINT "crm_clients_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_clients" ADD CONSTRAINT "crm_clients_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "crm_companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_clients" ADD CONSTRAINT "crm_clients_account_manager_id_fkey" FOREIGN KEY ("account_manager_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_clients" ADD CONSTRAINT "crm_clients_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_units"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_clients" ADD CONSTRAINT "crm_clients_tenant_service_id_fkey" FOREIGN KEY ("tenant_service_id") REFERENCES "tenant_services"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_clients" ADD CONSTRAINT "crm_clients_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_clients" ADD CONSTRAINT "crm_clients_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "crm_pipeline_stages" ADD CONSTRAINT "crm_pipeline_stages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "crm_deals" ADD CONSTRAINT "crm_deals_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_deals" ADD CONSTRAINT "crm_deals_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_deals" ADD CONSTRAINT "crm_deals_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "crm_pipeline_stages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "crm_deals" ADD CONSTRAINT "crm_deals_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_deals" ADD CONSTRAINT "crm_deals_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_deals" ADD CONSTRAINT "crm_deals_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "crm_deals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_activities" ADD CONSTRAINT "crm_activities_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "crm_meetings" ADD CONSTRAINT "crm_meetings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_meetings" ADD CONSTRAINT "crm_meetings_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_meetings" ADD CONSTRAINT "crm_meetings_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_meetings" ADD CONSTRAINT "crm_meetings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "crm_meeting_attendees" ADD CONSTRAINT "crm_meeting_attendees_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "crm_meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_meeting_attendees" ADD CONSTRAINT "crm_meeting_attendees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "crm_notes" ADD CONSTRAINT "crm_notes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_notes" ADD CONSTRAINT "crm_notes_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_notes" ADD CONSTRAINT "crm_notes_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_notes" ADD CONSTRAINT "crm_notes_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "crm_client_folders" ADD CONSTRAINT "crm_client_folders_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_client_folders" ADD CONSTRAINT "crm_client_folders_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "crm_client_files" ADD CONSTRAINT "crm_client_files_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_client_files" ADD CONSTRAINT "crm_client_files_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_client_files" ADD CONSTRAINT "crm_client_files_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "crm_client_folders"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_client_files" ADD CONSTRAINT "crm_client_files_parent_file_id_fkey" FOREIGN KEY ("parent_file_id") REFERENCES "crm_client_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_client_files" ADD CONSTRAINT "crm_client_files_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_client_files" ADD CONSTRAINT "crm_client_files_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "crm_contracts" ADD CONSTRAINT "crm_contracts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_contracts" ADD CONSTRAINT "crm_contracts_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "crm_contracts" ADD CONSTRAINT "crm_contracts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "crm_contracts" ADD CONSTRAINT "crm_contracts_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "projects" ADD CONSTRAINT "projects_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "projects" ADD CONSTRAINT "projects_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "deliverables" ADD CONSTRAINT "deliverables_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "deliverables" ADD CONSTRAINT "deliverables_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "crm_clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row-Level Security
ALTER TABLE "crm_companies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_companies" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_companies_tenant_isolation ON "crm_companies"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "crm_clients" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_clients" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_clients_tenant_isolation ON "crm_clients"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "crm_contacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_contacts" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_contacts_tenant_isolation ON "crm_contacts"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "crm_pipeline_stages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_pipeline_stages" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_pipeline_stages_tenant_isolation ON "crm_pipeline_stages"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "crm_deals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_deals" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_deals_tenant_isolation ON "crm_deals"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "crm_activities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_activities" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_activities_tenant_isolation ON "crm_activities"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "crm_meetings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_meetings" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_meetings_tenant_isolation ON "crm_meetings"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "crm_meeting_attendees" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_meeting_attendees" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_meeting_attendees_tenant_isolation ON "crm_meeting_attendees"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "crm_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_notes" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_notes_tenant_isolation ON "crm_notes"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "crm_client_folders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_client_folders" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_client_folders_tenant_isolation ON "crm_client_folders"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "crm_client_files" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_client_files" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_client_files_tenant_isolation ON "crm_client_files"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "crm_contracts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_contracts" FORCE ROW LEVEL SECURITY;
CREATE POLICY crm_contracts_tenant_isolation ON "crm_contracts"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "projects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "projects" FORCE ROW LEVEL SECURITY;
CREATE POLICY projects_tenant_isolation ON "projects"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "tasks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tasks" FORCE ROW LEVEL SECURITY;
CREATE POLICY tasks_tenant_isolation ON "tasks"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "deliverables" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "deliverables" FORCE ROW LEVEL SECURITY;
CREATE POLICY deliverables_tenant_isolation ON "deliverables"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoices" FORCE ROW LEVEL SECURITY;
CREATE POLICY invoices_tenant_isolation ON "invoices"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "support_tickets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "support_tickets" FORCE ROW LEVEL SECURITY;
CREATE POLICY support_tickets_tenant_isolation ON "support_tickets"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());
