-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED');
CREATE TYPE "ProjectMemberRole" AS ENUM ('LEAD', 'MEMBER');
CREATE TYPE "TaskStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'IN_REVIEW', 'BLOCKED', 'DONE');
CREATE TYPE "TaskPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
CREATE TYPE "DeliverableStatus" AS ENUM ('DRAFT', 'IN_PROGRESS', 'SUBMITTED', 'IN_REVIEW', 'APPROVED', 'CHANGES_REQUESTED');

-- AlterTable projects
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "team_id" UUID;
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "owner_id" UUID;
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "start_date" DATE;
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "due_date" DATE;

-- Migrate status string -> enum
ALTER TABLE "projects" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "projects" ALTER COLUMN "status" TYPE "ProjectStatus" USING (
  CASE upper("status")
    WHEN 'ACTIVE' THEN 'ACTIVE'::"ProjectStatus"
    WHEN 'ON_HOLD' THEN 'ON_HOLD'::"ProjectStatus"
    WHEN 'COMPLETED' THEN 'COMPLETED'::"ProjectStatus"
    WHEN 'CANCELLED' THEN 'CANCELLED'::"ProjectStatus"
    ELSE 'DRAFT'::"ProjectStatus"
  END
);
ALTER TABLE "projects" ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"ProjectStatus";

CREATE INDEX IF NOT EXISTS "projects_tenant_id_status_idx" ON "projects"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "projects_tenant_id_deleted_at_idx" ON "projects"("tenant_id", "deleted_at");

ALTER TABLE "projects" ADD CONSTRAINT "projects_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "projects" ADD CONSTRAINT "projects_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "projects" ADD CONSTRAINT "projects_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "projects" ADD CONSTRAINT "projects_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable project_members
CREATE TABLE "project_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "ProjectMemberRole" NOT NULL DEFAULT 'MEMBER',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "project_members_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "project_members_project_id_user_id_key" ON "project_members"("project_id", "user_id");
CREATE INDEX "project_members_tenant_id_idx" ON "project_members"("tenant_id");
CREATE INDEX "project_members_tenant_id_project_id_idx" ON "project_members"("tenant_id", "project_id");
CREATE INDEX "project_members_tenant_id_user_id_idx" ON "project_members"("tenant_id", "user_id");
CREATE INDEX "project_members_tenant_id_deleted_at_idx" ON "project_members"("tenant_id", "deleted_at");

ALTER TABLE "project_members" ADD CONSTRAINT "project_members_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable tasks
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "assignee_id" UUID;
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "due_date" DATE;
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "submitted_at" TIMESTAMP(3);
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "submission_note" TEXT;
ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM';

ALTER TABLE "tasks" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "tasks" ALTER COLUMN "status" TYPE "TaskStatus" USING (
  CASE upper("status")
    WHEN 'IN_PROGRESS' THEN 'IN_PROGRESS'::"TaskStatus"
    WHEN 'DOING' THEN 'IN_PROGRESS'::"TaskStatus"
    WHEN 'IN_REVIEW' THEN 'IN_REVIEW'::"TaskStatus"
    WHEN 'REVIEW' THEN 'IN_REVIEW'::"TaskStatus"
    WHEN 'BLOCKED' THEN 'BLOCKED'::"TaskStatus"
    WHEN 'DONE' THEN 'DONE'::"TaskStatus"
    WHEN 'COMPLETED' THEN 'DONE'::"TaskStatus"
    ELSE 'TODO'::"TaskStatus"
  END
);
ALTER TABLE "tasks" ALTER COLUMN "status" SET DEFAULT 'TODO'::"TaskStatus";

CREATE INDEX IF NOT EXISTS "tasks_tenant_id_assignee_id_idx" ON "tasks"("tenant_id", "assignee_id");
CREATE INDEX IF NOT EXISTS "tasks_tenant_id_status_idx" ON "tasks"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "tasks_tenant_id_deleted_at_idx" ON "tasks"("tenant_id", "deleted_at");

ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable deliverables
ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "task_id" UUID;
ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "assignee_id" UUID;
ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "submitted_at" TIMESTAMP(3);
ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "submission_note" TEXT;
ALTER TABLE "deliverables" ADD COLUMN IF NOT EXISTS "review_note" TEXT;

ALTER TABLE "deliverables" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "deliverables" ALTER COLUMN "status" TYPE "DeliverableStatus" USING (
  CASE upper("status")
    WHEN 'IN_PROGRESS' THEN 'IN_PROGRESS'::"DeliverableStatus"
    WHEN 'SUBMITTED' THEN 'SUBMITTED'::"DeliverableStatus"
    WHEN 'READY' THEN 'SUBMITTED'::"DeliverableStatus"
    WHEN 'IN_REVIEW' THEN 'IN_REVIEW'::"DeliverableStatus"
    WHEN 'REVIEW' THEN 'IN_REVIEW'::"DeliverableStatus"
    WHEN 'APPROVED' THEN 'APPROVED'::"DeliverableStatus"
    WHEN 'CHANGES_REQUESTED' THEN 'CHANGES_REQUESTED'::"DeliverableStatus"
    WHEN 'STAGING' THEN 'IN_PROGRESS'::"DeliverableStatus"
    ELSE 'DRAFT'::"DeliverableStatus"
  END
);
ALTER TABLE "deliverables" ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"DeliverableStatus";

CREATE INDEX IF NOT EXISTS "deliverables_tenant_id_task_id_idx" ON "deliverables"("tenant_id", "task_id");
CREATE INDEX IF NOT EXISTS "deliverables_tenant_id_status_idx" ON "deliverables"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "deliverables_tenant_id_deleted_at_idx" ON "deliverables"("tenant_id", "deleted_at");

ALTER TABLE "deliverables" ADD CONSTRAINT "deliverables_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "deliverables" ADD CONSTRAINT "deliverables_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "deliverables" ADD CONSTRAINT "deliverables_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "deliverables" ADD CONSTRAINT "deliverables_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS for project_members
ALTER TABLE "project_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_members" FORCE ROW LEVEL SECURITY;
CREATE POLICY project_members_tenant_isolation ON "project_members"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());
