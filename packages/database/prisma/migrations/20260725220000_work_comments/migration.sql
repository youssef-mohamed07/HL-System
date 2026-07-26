CREATE TABLE "work_comments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "task_id" UUID,
    "deliverable_id" UUID,
    "author_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    CONSTRAINT "work_comments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "work_comments_tenant_id_idx" ON "work_comments"("tenant_id");
CREATE INDEX "work_comments_tenant_id_project_id_idx" ON "work_comments"("tenant_id", "project_id");
CREATE INDEX "work_comments_tenant_id_task_id_created_at_idx" ON "work_comments"("tenant_id", "task_id", "created_at");
CREATE INDEX "work_comments_tenant_id_deliverable_id_created_at_idx" ON "work_comments"("tenant_id", "deliverable_id", "created_at");
CREATE INDEX "work_comments_tenant_id_deleted_at_idx" ON "work_comments"("tenant_id", "deleted_at");

ALTER TABLE "work_comments" ADD CONSTRAINT "work_comments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_comments" ADD CONSTRAINT "work_comments_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_comments" ADD CONSTRAINT "work_comments_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_comments" ADD CONSTRAINT "work_comments_deliverable_id_fkey" FOREIGN KEY ("deliverable_id") REFERENCES "deliverables"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_comments" ADD CONSTRAINT "work_comments_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "work_comments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "work_comments" FORCE ROW LEVEL SECURITY;
CREATE POLICY work_comments_tenant_isolation ON "work_comments"
  USING (app_is_platform_admin() OR tenant_id = app_current_tenant_id())
  WITH CHECK (app_is_platform_admin() OR tenant_id = app_current_tenant_id());
