CREATE TYPE "EntityStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');

CREATE TYPE "TeamMemberStatus" AS ENUM ('ACTIVE', 'INACTIVE');

CREATE TYPE "TeamMemberRole" AS ENUM ('LEAD', 'MEMBER', 'CONTRIBUTOR');

CREATE TYPE "CustomFieldType" AS ENUM ('TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT', 'MULTI_SELECT');

CREATE TYPE "TaggableEntityType" AS ENUM ('CLIENT_WORKSPACE', 'PROJECT', 'TASK', 'FILE', 'DELIVERABLE', 'USER', 'TEAM', 'BUSINESS_UNIT');

CREATE TYPE "CustomFieldEntityType" AS ENUM ('CLIENT_WORKSPACE', 'PROJECT', 'TASK', 'USER', 'TEAM', 'BUSINESS_UNIT');

CREATE TYPE "LabelableEntityType" AS ENUM ('CLIENT_WORKSPACE', 'PROJECT', 'TASK', 'FILE', 'DELIVERABLE', 'USER', 'TEAM', 'BUSINESS_UNIT');

-- Business domain tables
CREATE TABLE "business_units" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "business_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "business_unit_id" UUID,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "positions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "positions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teams" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "business_unit_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "position_id" UUID,
    "business_unit_id" UUID NOT NULL,
    "role" "TeamMemberRole" NOT NULL DEFAULT 'MEMBER',
    "status" "TeamMemberStatus" NOT NULL DEFAULT 'ACTIVE',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "team_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_services" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "catalog_id" UUID,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "tenant_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_workspaces" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "company" TEXT,
    "logo_url" TEXT,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "owner_id" UUID,
    "business_unit_id" UUID,
    "primary_account_manager_id" UUID,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "client_workspaces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_business_units" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "business_unit_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_business_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_workspace_business_units" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "client_workspace_id" UUID NOT NULL,
    "business_unit_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "client_workspace_business_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tags" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#0F766E',
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tag_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "tag_id" UUID NOT NULL,
    "entity_type" "TaggableEntityType" NOT NULL,
    "entity_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tag_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "labels" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#334155',
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "labels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "label_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "label_id" UUID NOT NULL,
    "entity_type" "LabelableEntityType" NOT NULL,
    "entity_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "label_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_field_definitions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "entity_type" "CustomFieldEntityType" NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "field_type" "CustomFieldType" NOT NULL,
    "options" JSONB NOT NULL DEFAULT '[]',
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "status" "EntityStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "custom_field_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_field_values" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "definition_id" UUID NOT NULL,
    "entity_type" "CustomFieldEntityType" NOT NULL,
    "entity_id" UUID NOT NULL,
    "value" JSONB NOT NULL DEFAULT 'null',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "custom_field_values_pkey" PRIMARY KEY ("id")
);

-- CreateIndex (Phase 2 domain only — foundation indexes already applied)
CREATE INDEX "business_units_tenant_id_idx" ON "business_units"("tenant_id");

-- CreateIndex
CREATE INDEX "business_units_tenant_id_status_idx" ON "business_units"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "business_units_tenant_id_deleted_at_idx" ON "business_units"("tenant_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "business_units_tenant_id_key_key" ON "business_units"("tenant_id", "key");

-- CreateIndex
CREATE INDEX "departments_tenant_id_idx" ON "departments"("tenant_id");

-- CreateIndex
CREATE INDEX "departments_tenant_id_business_unit_id_idx" ON "departments"("tenant_id", "business_unit_id");

-- CreateIndex
CREATE INDEX "departments_tenant_id_deleted_at_idx" ON "departments"("tenant_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "departments_tenant_id_key_key" ON "departments"("tenant_id", "key");

-- CreateIndex
CREATE INDEX "positions_tenant_id_idx" ON "positions"("tenant_id");

-- CreateIndex
CREATE INDEX "positions_tenant_id_deleted_at_idx" ON "positions"("tenant_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "positions_tenant_id_key_key" ON "positions"("tenant_id", "key");

-- CreateIndex
CREATE INDEX "teams_tenant_id_idx" ON "teams"("tenant_id");

-- CreateIndex
CREATE INDEX "teams_tenant_id_business_unit_id_idx" ON "teams"("tenant_id", "business_unit_id");

-- CreateIndex
CREATE INDEX "teams_tenant_id_deleted_at_idx" ON "teams"("tenant_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "teams_tenant_id_key_key" ON "teams"("tenant_id", "key");

-- CreateIndex
CREATE INDEX "team_members_tenant_id_idx" ON "team_members"("tenant_id");

-- CreateIndex
CREATE INDEX "team_members_tenant_id_team_id_idx" ON "team_members"("tenant_id", "team_id");

-- CreateIndex
CREATE INDEX "team_members_tenant_id_user_id_idx" ON "team_members"("tenant_id", "user_id");

-- CreateIndex
CREATE INDEX "team_members_tenant_id_deleted_at_idx" ON "team_members"("tenant_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "team_members_tenant_id_team_id_user_id_key" ON "team_members"("tenant_id", "team_id", "user_id");

-- CreateIndex
CREATE INDEX "tenant_services_tenant_id_idx" ON "tenant_services"("tenant_id");

-- CreateIndex
CREATE INDEX "tenant_services_tenant_id_deleted_at_idx" ON "tenant_services"("tenant_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_services_tenant_id_key_key" ON "tenant_services"("tenant_id", "key");

-- CreateIndex
CREATE INDEX "client_workspaces_tenant_id_idx" ON "client_workspaces"("tenant_id");

-- CreateIndex
CREATE INDEX "client_workspaces_tenant_id_status_idx" ON "client_workspaces"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "client_workspaces_tenant_id_deleted_at_idx" ON "client_workspaces"("tenant_id", "deleted_at");

-- CreateIndex
CREATE INDEX "client_workspaces_tenant_id_name_idx" ON "client_workspaces"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "user_business_units_tenant_id_idx" ON "user_business_units"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_business_units_user_id_business_unit_id_key" ON "user_business_units"("user_id", "business_unit_id");

-- CreateIndex
CREATE INDEX "client_workspace_business_units_tenant_id_idx" ON "client_workspace_business_units"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "client_workspace_business_units_client_workspace_id_busines_key" ON "client_workspace_business_units"("client_workspace_id", "business_unit_id");

-- CreateIndex
CREATE INDEX "tags_tenant_id_idx" ON "tags"("tenant_id");

-- CreateIndex
CREATE INDEX "tags_tenant_id_deleted_at_idx" ON "tags"("tenant_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "tags_tenant_id_name_key" ON "tags"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "tag_assignments_tenant_id_entity_type_entity_id_idx" ON "tag_assignments"("tenant_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "tag_assignments_tenant_id_idx" ON "tag_assignments"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "tag_assignments_tenant_id_tag_id_entity_type_entity_id_key" ON "tag_assignments"("tenant_id", "tag_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "labels_tenant_id_idx" ON "labels"("tenant_id");

-- CreateIndex
CREATE INDEX "labels_tenant_id_deleted_at_idx" ON "labels"("tenant_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "labels_tenant_id_name_key" ON "labels"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "label_assignments_tenant_id_entity_type_entity_id_idx" ON "label_assignments"("tenant_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "label_assignments_tenant_id_idx" ON "label_assignments"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "label_assignments_tenant_id_label_id_entity_type_entity_id_key" ON "label_assignments"("tenant_id", "label_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "custom_field_definitions_tenant_id_idx" ON "custom_field_definitions"("tenant_id");

-- CreateIndex
CREATE INDEX "custom_field_definitions_tenant_id_entity_type_idx" ON "custom_field_definitions"("tenant_id", "entity_type");

-- CreateIndex
CREATE INDEX "custom_field_definitions_tenant_id_deleted_at_idx" ON "custom_field_definitions"("tenant_id", "deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "custom_field_definitions_tenant_id_entity_type_key_key" ON "custom_field_definitions"("tenant_id", "entity_type", "key");

-- CreateIndex
CREATE INDEX "custom_field_values_tenant_id_entity_type_entity_id_idx" ON "custom_field_values"("tenant_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "custom_field_values_tenant_id_idx" ON "custom_field_values"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "custom_field_values_tenant_id_definition_id_entity_id_key" ON "custom_field_values"("tenant_id", "definition_id", "entity_id");

-- AddForeignKey (Phase 2 domain only — foundation FKs already applied)
ALTER TABLE "business_units" ADD CONSTRAINT "business_units_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_units" ADD CONSTRAINT "business_units_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "business_units" ADD CONSTRAINT "business_units_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_units"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "positions" ADD CONSTRAINT "positions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "positions" ADD CONSTRAINT "positions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "positions" ADD CONSTRAINT "positions_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_members" ADD CONSTRAINT "team_members_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_services" ADD CONSTRAINT "tenant_services_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_services" ADD CONSTRAINT "tenant_services_catalog_id_fkey" FOREIGN KEY ("catalog_id") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_services" ADD CONSTRAINT "tenant_services_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_services" ADD CONSTRAINT "tenant_services_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_workspaces" ADD CONSTRAINT "client_workspaces_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_workspaces" ADD CONSTRAINT "client_workspaces_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_workspaces" ADD CONSTRAINT "client_workspaces_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_units"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_workspaces" ADD CONSTRAINT "client_workspaces_primary_account_manager_id_fkey" FOREIGN KEY ("primary_account_manager_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_workspaces" ADD CONSTRAINT "client_workspaces_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_workspaces" ADD CONSTRAINT "client_workspaces_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_business_units" ADD CONSTRAINT "user_business_units_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_business_units" ADD CONSTRAINT "user_business_units_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_business_units" ADD CONSTRAINT "user_business_units_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_workspace_business_units" ADD CONSTRAINT "client_workspace_business_units_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_workspace_business_units" ADD CONSTRAINT "client_workspace_business_units_client_workspace_id_fkey" FOREIGN KEY ("client_workspace_id") REFERENCES "client_workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_workspace_business_units" ADD CONSTRAINT "client_workspace_business_units_business_unit_id_fkey" FOREIGN KEY ("business_unit_id") REFERENCES "business_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tags" ADD CONSTRAINT "tags_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tags" ADD CONSTRAINT "tags_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tags" ADD CONSTRAINT "tags_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tag_assignments" ADD CONSTRAINT "tag_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tag_assignments" ADD CONSTRAINT "tag_assignments_tag_id_fkey" FOREIGN KEY ("tag_id") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "labels" ADD CONSTRAINT "labels_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "labels" ADD CONSTRAINT "labels_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "labels" ADD CONSTRAINT "labels_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "label_assignments" ADD CONSTRAINT "label_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "label_assignments" ADD CONSTRAINT "label_assignments_label_id_fkey" FOREIGN KEY ("label_id") REFERENCES "labels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_field_definitions" ADD CONSTRAINT "custom_field_definitions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_field_definitions" ADD CONSTRAINT "custom_field_definitions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_field_definitions" ADD CONSTRAINT "custom_field_definitions_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_field_values" ADD CONSTRAINT "custom_field_values_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_field_values" ADD CONSTRAINT "custom_field_values_definition_id_fkey" FOREIGN KEY ("definition_id") REFERENCES "custom_field_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Row-Level Security for business domain
ALTER TABLE "business_units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "business_units" FORCE ROW LEVEL SECURITY;
CREATE POLICY business_units_tenant_isolation ON "business_units"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "departments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "departments" FORCE ROW LEVEL SECURITY;
CREATE POLICY departments_tenant_isolation ON "departments"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "positions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "positions" FORCE ROW LEVEL SECURITY;
CREATE POLICY positions_tenant_isolation ON "positions"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "teams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "teams" FORCE ROW LEVEL SECURITY;
CREATE POLICY teams_tenant_isolation ON "teams"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "team_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "team_members" FORCE ROW LEVEL SECURITY;
CREATE POLICY team_members_tenant_isolation ON "team_members"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "tenant_services" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_services" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_services_tenant_isolation ON "tenant_services"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "client_workspaces" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "client_workspaces" FORCE ROW LEVEL SECURITY;
CREATE POLICY client_workspaces_tenant_isolation ON "client_workspaces"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "user_business_units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "user_business_units" FORCE ROW LEVEL SECURITY;
CREATE POLICY user_business_units_tenant_isolation ON "user_business_units"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "client_workspace_business_units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "client_workspace_business_units" FORCE ROW LEVEL SECURITY;
CREATE POLICY client_workspace_business_units_tenant_isolation ON "client_workspace_business_units"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "tags" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tags" FORCE ROW LEVEL SECURITY;
CREATE POLICY tags_tenant_isolation ON "tags"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "tag_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tag_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY tag_assignments_tenant_isolation ON "tag_assignments"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "labels" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "labels" FORCE ROW LEVEL SECURITY;
CREATE POLICY labels_tenant_isolation ON "labels"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "label_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "label_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY label_assignments_tenant_isolation ON "label_assignments"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "custom_field_definitions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "custom_field_definitions" FORCE ROW LEVEL SECURITY;
CREATE POLICY custom_field_definitions_tenant_isolation ON "custom_field_definitions"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

ALTER TABLE "custom_field_values" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "custom_field_values" FORCE ROW LEVEL SECURITY;
CREATE POLICY custom_field_values_tenant_isolation ON "custom_field_values"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());

