-- AlterTable
ALTER TABLE "document" ADD COLUMN     "current_version_id" UUID;

-- AlterTable
ALTER TABLE "document_content" ADD COLUMN     "content_hash" TEXT;

-- CreateTable
CREATE TABLE "document_version" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "state" BYTEA NOT NULL,
    "content_hash" TEXT NOT NULL,
    "change_summary" TEXT,
    "change_reason" TEXT,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note_edited_by" UUID,
    "note_edited_at" TIMESTAMPTZ,

    CONSTRAINT "document_version_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "document_version_workspace_id_id_key" ON "document_version"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "document_version_document_id_label_key" ON "document_version"("document_id", "label");

-- AddForeignKey
ALTER TABLE "document" ADD CONSTRAINT "document_workspace_id_current_version_id_fkey" FOREIGN KEY ("workspace_id", "current_version_id") REFERENCES "document_version"("workspace_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_workspace_id_document_id_fkey" FOREIGN KEY ("workspace_id", "document_id") REFERENCES "document"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_note_edited_by_fkey" FOREIGN KEY ("note_edited_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

