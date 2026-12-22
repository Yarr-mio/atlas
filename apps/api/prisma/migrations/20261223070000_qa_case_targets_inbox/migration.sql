-- CreateTable
CREATE TABLE "qa_case_target" (
    "workspace_id" UUID NOT NULL,
    "qa_case_id" UUID NOT NULL,
    "anchor_id" UUID NOT NULL,
    "pos" INTEGER NOT NULL,

    CONSTRAINT "qa_case_target_pkey" PRIMARY KEY ("qa_case_id","anchor_id")
);

-- CreateIndex
CREATE INDEX "qa_case_target_workspace_id_anchor_id_idx" ON "qa_case_target"("workspace_id", "anchor_id");

-- AddForeignKey
ALTER TABLE "qa_case_target" ADD CONSTRAINT "qa_case_target_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_case_target" ADD CONSTRAINT "qa_case_target_workspace_id_qa_case_id_fkey" FOREIGN KEY ("workspace_id", "qa_case_id") REFERENCES "qa_case"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_case_target" ADD CONSTRAINT "qa_case_target_workspace_id_anchor_id_fkey" FOREIGN KEY ("workspace_id", "anchor_id") REFERENCES "anchor"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterEnum
ALTER TYPE "inbox_kind" ADD VALUE 'qa_case_assigned';

-- AlterTable
ALTER TABLE "inbox_item" ADD COLUMN "qa_case_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "inbox_item_recipient_id_kind_qa_case_id_key" ON "inbox_item"("recipient_id", "kind", "qa_case_id");

-- AddForeignKey
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_workspace_id_qa_case_id_fkey" FOREIGN KEY ("workspace_id", "qa_case_id") REFERENCES "qa_case"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 받은함 원천 칸에 qa_case_id를 더함. 같은 트랜잭션에서 더한 enum 값은 글자로 비교
ALTER TABLE "inbox_item" DROP CONSTRAINT "inbox_item_source_check";
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_source_check" CHECK (
    num_nonnulls("version_approval_id", "comment_message_id", "issue_id", "status_update_id", "qa_case_id") = 1
    AND ("kind"::text IN ('version_approved', 'version_approval_revoked')) = ("version_approval_id" IS NOT NULL)
    AND ("kind"::text = 'mention') = ("comment_message_id" IS NOT NULL)
    AND ("kind"::text = 'issue_assigned') = ("issue_id" IS NOT NULL)
    AND ("kind"::text = 'issue_handoff') = ("status_update_id" IS NOT NULL)
    AND ("kind"::text = 'qa_case_assigned') = ("qa_case_id" IS NOT NULL)
);
