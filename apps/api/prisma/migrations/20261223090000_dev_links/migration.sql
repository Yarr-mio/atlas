-- 개발 연결 기반(W12): 개발 문서 anchor · 개발 담당 · 기획 변경 알림

-- CreateEnum
CREATE TYPE "change_notice_event" AS ENUM ('tag', 'restore');

-- AlterEnum: 아래에서 dev_doc 행을 바로 넣는다. ADD VALUE로 더한 값은 같은 트랜잭션에서 쓸 수 없어 타입을 새로 만든다
ALTER TYPE "anchor_kind" RENAME TO "anchor_kind_old";
CREATE TYPE "anchor_kind" AS ENUM ('requirement', 'ia_node', 'policy_row', 'flow_step', 'screen', 'section', 'screen_element', 'description_pin', 'dev_doc');
ALTER TABLE "anchor" ALTER COLUMN "kind" TYPE "anchor_kind" USING ("kind"::text::"anchor_kind");
DROP TYPE "anchor_kind_old";

-- AlterEnum
ALTER TYPE "inbox_kind" ADD VALUE 'plan_change';
ALTER TYPE "inbox_kind" ADD VALUE 'schedule_impact';

-- AlterTable
ALTER TABLE "anchor" ADD COLUMN     "dev_doc_id" UUID,
ALTER COLUMN "document_id" DROP NOT NULL,
ALTER COLUMN "content_hash" DROP NOT NULL;

-- AlterTable
ALTER TABLE "inbox_item" ADD COLUMN     "change_notice_id" UUID;

-- AlterTable
ALTER TABLE "link" ADD COLUMN     "target_dev_doc_id" UUID;

-- CreateTable
CREATE TABLE "change_notice" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "version_id" UUID NOT NULL,
    "from_version_id" UUID,
    "event" "change_notice_event" NOT NULL,
    "recipient_id" UUID NOT NULL,
    "anchor_ids" UUID[],
    "restore_reason" TEXT,
    "sent_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acknowledged_at" TIMESTAMPTZ,
    "applied_at" TIMESTAMPTZ,
    "schedule_impact_note" TEXT,

    CONSTRAINT "change_notice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "anchor_assignee" (
    "anchor_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "anchor_assignee_pkey" PRIMARY KEY ("anchor_id")
);

-- CreateIndex
CREATE INDEX "change_notice_version_id_sent_at_idx" ON "change_notice"("version_id", "sent_at");

-- CreateIndex
CREATE UNIQUE INDEX "change_notice_workspace_id_id_key" ON "change_notice"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "anchor_assignee_workspace_id_user_id_idx" ON "anchor_assignee"("workspace_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "anchor_assignee_workspace_id_anchor_id_key" ON "anchor_assignee"("workspace_id", "anchor_id");

-- CreateIndex
CREATE UNIQUE INDEX "anchor_dev_doc_id_key" ON "anchor"("dev_doc_id");

-- CreateIndex
CREATE UNIQUE INDEX "inbox_item_recipient_id_kind_change_notice_id_key" ON "inbox_item"("recipient_id", "kind", "change_notice_id");

-- AddForeignKey
ALTER TABLE "change_notice" ADD CONSTRAINT "change_notice_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "change_notice" ADD CONSTRAINT "change_notice_workspace_id_version_id_fkey" FOREIGN KEY ("workspace_id", "version_id") REFERENCES "document_version"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "change_notice" ADD CONSTRAINT "change_notice_workspace_id_from_version_id_fkey" FOREIGN KEY ("workspace_id", "from_version_id") REFERENCES "document_version"("workspace_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "change_notice" ADD CONSTRAINT "change_notice_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anchor" ADD CONSTRAINT "anchor_workspace_id_dev_doc_id_fkey" FOREIGN KEY ("workspace_id", "dev_doc_id") REFERENCES "dev_doc"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anchor_assignee" ADD CONSTRAINT "anchor_assignee_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anchor_assignee" ADD CONSTRAINT "anchor_assignee_workspace_id_anchor_id_fkey" FOREIGN KEY ("workspace_id", "anchor_id") REFERENCES "anchor"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "anchor_assignee" ADD CONSTRAINT "anchor_assignee_workspace_id_user_id_fkey" FOREIGN KEY ("workspace_id", "user_id") REFERENCES "workspace_member"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_workspace_id_change_notice_id_fkey" FOREIGN KEY ("workspace_id", "change_notice_id") REFERENCES "change_notice"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 이미 있는 개발 문서마다 anchor 하나(휴지통 문서는 deleted)
INSERT INTO "anchor" ("id", "workspace_id", "dev_doc_id", "item_key", "kind", "label", "deleted", "updated_at")
SELECT gen_random_uuid(), "workspace_id", "id", "id", 'dev_doc', "title", "deleted_at" IS NOT NULL, CURRENT_TIMESTAMP
FROM "dev_doc";

-- 기획 문서 항목 또는 개발 문서 중 정확히 하나. content_hash는 기획 문서 항목만(알림 노트 6절)
ALTER TABLE "anchor" ADD CONSTRAINT "anchor_owner_check" CHECK (
    num_nonnulls("document_id", "dev_doc_id") = 1
    AND ("kind" = 'dev_doc') = ("dev_doc_id" IS NOT NULL)
    AND ("content_hash" IS NULL) = ("dev_doc_id" IS NOT NULL)
);

-- 받은함 원천 칸에 change_notice_id를 더함. 같은 트랜잭션에서 더한 enum 값은 글자로 비교
ALTER TABLE "inbox_item" DROP CONSTRAINT "inbox_item_source_check";
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_source_check" CHECK (
    num_nonnulls("version_approval_id", "comment_message_id", "issue_id", "status_update_id", "qa_case_id", "change_notice_id") = 1
    AND ("kind"::text IN ('version_approved', 'version_approval_revoked')) = ("version_approval_id" IS NOT NULL)
    AND ("kind"::text = 'mention') = ("comment_message_id" IS NOT NULL)
    AND ("kind"::text = 'issue_assigned') = ("issue_id" IS NOT NULL)
    AND ("kind"::text = 'issue_handoff') = ("status_update_id" IS NOT NULL)
    AND ("kind"::text = 'qa_case_assigned') = ("qa_case_id" IS NOT NULL)
    AND ("kind"::text IN ('plan_change', 'schedule_impact')) = ("change_notice_id" IS NOT NULL)
);
