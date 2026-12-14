-- AlterEnum
ALTER TYPE "anchor_kind" ADD VALUE 'section';

-- AlterTable
ALTER TABLE "asset" ADD COLUMN     "verified_at" TIMESTAMPTZ;

-- CreateTable
CREATE TABLE "document_asset" (
    "document_id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,

    CONSTRAINT "document_asset_pkey" PRIMARY KEY ("document_id","asset_id")
);

-- CreateIndex
CREATE INDEX "document_asset_workspace_id_asset_id_idx" ON "document_asset"("workspace_id", "asset_id");

-- AddForeignKey
ALTER TABLE "document_asset" ADD CONSTRAINT "document_asset_workspace_id_document_id_fkey" FOREIGN KEY ("workspace_id", "document_id") REFERENCES "document"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_asset" ADD CONSTRAINT "document_asset_workspace_id_asset_id_fkey" FOREIGN KEY ("workspace_id", "asset_id") REFERENCES "asset"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
