-- CreateTable
CREATE TABLE "trash_item" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "target_id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "deleted_by" UUID,
    "deleted_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trash_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "trash_item_workspace_id_project_id_deleted_at_idx" ON "trash_item"("workspace_id", "project_id", "deleted_at" DESC);

-- CreateIndex
CREATE INDEX "trash_item_deleted_at_idx" ON "trash_item"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "trash_item_workspace_id_id_key" ON "trash_item"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "trash_item_workspace_id_kind_target_id_key" ON "trash_item"("workspace_id", "kind", "target_id");

-- AddForeignKey
ALTER TABLE "trash_item" ADD CONSTRAINT "trash_item_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trash_item" ADD CONSTRAINT "trash_item_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "project"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trash_item" ADD CONSTRAINT "trash_item_deleted_by_fkey" FOREIGN KEY ("deleted_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
