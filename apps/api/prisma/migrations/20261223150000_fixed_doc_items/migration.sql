-- 공통 고정 문서 기반(W11-2): 항목 anchor 종류 · 옛 이름 · AI용 Markdown

-- CreateEnum
CREATE TYPE "render_format" AS ENUM ('ai_md');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "anchor_kind" ADD VALUE 'endpoint';
ALTER TYPE "anchor_kind" ADD VALUE 'api_schema';
ALTER TYPE "anchor_kind" ADD VALUE 'error_code';
ALTER TYPE "anchor_kind" ADD VALUE 'erd_table';
ALTER TYPE "anchor_kind" ADD VALUE 'erd_column';
ALTER TYPE "anchor_kind" ADD VALUE 'arch_node';
ALTER TYPE "anchor_kind" ADD VALUE 'environment';
ALTER TYPE "anchor_kind" ADD VALUE 'env_var';

-- AlterTable
ALTER TABLE "anchor" ADD COLUMN     "pending_names" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "document_render" (
    "document_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "format" "render_format" NOT NULL DEFAULT 'ai_md',
    "content" TEXT NOT NULL,
    "outline" JSONB NOT NULL,
    "source_updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "document_render_pkey" PRIMARY KEY ("document_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "document_render_workspace_id_document_id_key" ON "document_render"("workspace_id", "document_id");

-- AddForeignKey
ALTER TABLE "document_render" ADD CONSTRAINT "document_render_workspace_id_document_id_fkey" FOREIGN KEY ("workspace_id", "document_id") REFERENCES "document"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

