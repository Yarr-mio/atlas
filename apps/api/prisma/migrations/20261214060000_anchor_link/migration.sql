-- CreateEnum
CREATE TYPE "anchor_kind" AS ENUM ('requirement', 'ia_node', 'policy_row', 'flow_step', 'screen');

-- CreateEnum
CREATE TYPE "link_kind" AS ENUM ('trace', 'wikilink');

-- CreateEnum
CREATE TYPE "link_origin" AS ENUM ('document', 'issue');

-- CreateTable
CREATE TABLE "anchor" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "item_key" UUID NOT NULL,
    "kind" "anchor_kind" NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "code" TEXT,
    "content_hash" TEXT NOT NULL,
    "deleted" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "anchor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "link" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "source_anchor_id" UUID NOT NULL,
    "target_anchor_id" UUID,
    "target_label" TEXT NOT NULL DEFAULT '',
    "kind" "link_kind" NOT NULL,
    "origin" "link_origin" NOT NULL,
    "link_key" UUID NOT NULL,
    "acknowledged_hash" TEXT,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "link_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "anchor_workspace_id_id_key" ON "anchor"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "anchor_document_id_item_key_key" ON "anchor"("document_id", "item_key");

-- CreateIndex
CREATE INDEX "link_target_anchor_id_idx" ON "link"("target_anchor_id");

-- CreateIndex
CREATE UNIQUE INDEX "link_workspace_id_id_key" ON "link"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "link_source_anchor_id_link_key_key" ON "link"("source_anchor_id", "link_key");

-- AddForeignKey
ALTER TABLE "anchor" ADD CONSTRAINT "anchor_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anchor" ADD CONSTRAINT "anchor_workspace_id_document_id_fkey" FOREIGN KEY ("workspace_id", "document_id") REFERENCES "document"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "link" ADD CONSTRAINT "link_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "link" ADD CONSTRAINT "link_workspace_id_source_anchor_id_fkey" FOREIGN KEY ("workspace_id", "source_anchor_id") REFERENCES "anchor"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey: 복합 FK의 SET NULL은 대상 칸만 비운다(ERD E-7, PG15+). Prisma가 다시 만들면 칸 지정이 사라지니 검토할 것
ALTER TABLE "link" ADD CONSTRAINT "link_workspace_id_target_anchor_id_fkey" FOREIGN KEY ("workspace_id", "target_anchor_id") REFERENCES "anchor"("workspace_id", "id") ON DELETE SET NULL ("target_anchor_id") ON UPDATE CASCADE;
