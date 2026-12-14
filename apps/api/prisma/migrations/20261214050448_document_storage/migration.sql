-- AlterTable
ALTER TABLE "document" ADD COLUMN     "created_by" UUID,
ADD COLUMN     "parent_id" UUID,
ADD COLUMN     "sort_key" TEXT,
ADD COLUMN     "title" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "document_content" (
    "document_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "state" BYTEA NOT NULL,
    "schema_version" INTEGER NOT NULL,
    "size" INTEGER NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "document_content_pkey" PRIMARY KEY ("document_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "document_content_workspace_id_document_id_key" ON "document_content"("workspace_id", "document_id");

-- CreateIndex
CREATE INDEX "document_workspace_id_parent_id_idx" ON "document"("workspace_id", "parent_id");

-- AddForeignKey
ALTER TABLE "document" ADD CONSTRAINT "document_workspace_id_parent_id_fkey" FOREIGN KEY ("workspace_id", "parent_id") REFERENCES "document"("workspace_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document" ADD CONSTRAINT "document_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_content" ADD CONSTRAINT "document_content_workspace_id_document_id_fkey" FOREIGN KEY ("workspace_id", "document_id") REFERENCES "document"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
