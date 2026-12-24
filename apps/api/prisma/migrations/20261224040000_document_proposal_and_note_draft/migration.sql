-- CreateEnum
CREATE TYPE "document_proposal_status" AS ENUM ('open', 'accepted', 'rejected', 'conflicted');

-- AlterTable
ALTER TABLE "document"
ADD COLUMN "draft_change_summary" TEXT,
ADD COLUMN "draft_change_reason" TEXT,
ADD COLUMN "draft_change_note_updated_at" TIMESTAMPTZ;

-- CreateTable
CREATE TABLE "document_proposal" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "grant_id" UUID,
    "user_id" UUID NOT NULL,
    "client_name" TEXT,
    "base_rev" TEXT NOT NULL,
    "base_anchor_hashes" JSONB NOT NULL DEFAULT '{}',
    "intent" TEXT NOT NULL,
    "ops_json" JSONB NOT NULL,
    "status" "document_proposal_status" NOT NULL DEFAULT 'open',
    "resolved_by" UUID,
    "resolved_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "document_proposal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "document_proposal_workspace_id_id_key" ON "document_proposal"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "document_proposal_workspace_id_document_id_status_idx" ON "document_proposal"("workspace_id", "document_id", "status");

-- AddForeignKey
ALTER TABLE "document_proposal" ADD CONSTRAINT "document_proposal_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_proposal" ADD CONSTRAINT "document_proposal_workspace_id_document_id_fkey" FOREIGN KEY ("workspace_id", "document_id") REFERENCES "document"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_proposal" ADD CONSTRAINT "document_proposal_grant_id_fkey" FOREIGN KEY ("grant_id") REFERENCES "agent_grant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_proposal" ADD CONSTRAINT "document_proposal_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_proposal" ADD CONSTRAINT "document_proposal_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
