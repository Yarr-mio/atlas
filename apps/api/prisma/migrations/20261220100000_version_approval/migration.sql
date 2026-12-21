-- CreateTable
CREATE TABLE "project_planning_approver" (
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_planning_approver_pkey" PRIMARY KEY ("project_id","user_id")
);

-- CreateTable
CREATE TABLE "version_approval" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "version_id" UUID NOT NULL,
    "approver_id" UUID NOT NULL,
    "approved_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_by" UUID,
    "revoked_at" TIMESTAMPTZ,
    "revoke_reason" TEXT,

    CONSTRAINT "version_approval_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "project_planning_approver_workspace_id_user_id_idx" ON "project_planning_approver"("workspace_id", "user_id");

-- CreateIndex
CREATE INDEX "version_approval_version_id_approved_at_idx" ON "version_approval"("version_id", "approved_at");

-- CreateIndex
CREATE UNIQUE INDEX "version_approval_workspace_id_id_key" ON "version_approval"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "version_approval_version_id_key" ON "version_approval"("version_id") WHERE (revoked_at IS NULL);

-- AddForeignKey
ALTER TABLE "project_planning_approver" ADD CONSTRAINT "project_planning_approver_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_planning_approver" ADD CONSTRAINT "project_planning_approver_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "project"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_planning_approver" ADD CONSTRAINT "project_planning_approver_workspace_id_user_id_fkey" FOREIGN KEY ("workspace_id", "user_id") REFERENCES "workspace_member"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "version_approval" ADD CONSTRAINT "version_approval_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "version_approval" ADD CONSTRAINT "version_approval_workspace_id_version_id_fkey" FOREIGN KEY ("workspace_id", "version_id") REFERENCES "document_version"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "version_approval" ADD CONSTRAINT "version_approval_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "version_approval" ADD CONSTRAINT "version_approval_revoked_by_fkey" FOREIGN KEY ("revoked_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

