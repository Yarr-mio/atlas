-- AlterTable
ALTER TABLE "qa_bug_report" ADD COLUMN "assignee_id" UUID;
ALTER TABLE "qa_bug_report" ADD COLUMN "assigned_by_id" UUID;

-- CreateIndex
CREATE INDEX "qa_bug_report_workspace_id_assignee_id_status_idx" ON "qa_bug_report"("workspace_id", "assignee_id", "status");

-- AddForeignKey
ALTER TABLE "qa_bug_report" ADD CONSTRAINT "qa_bug_report_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_report" ADD CONSTRAINT "qa_bug_report_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "qa_bug_fix" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "bug_report_id" UUID NOT NULL,
    "round" INTEGER NOT NULL,
    "cause" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "extra_action" TEXT,
    "deploy" TEXT,
    "links" JSONB NOT NULL DEFAULT '[]',
    "via" TEXT,
    "fail_memo" TEXT,
    "fail_environment" TEXT,
    "fail_by" UUID,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "qa_bug_fix_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qa_bug_activity" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "bug_report_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "via" TEXT,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "qa_bug_activity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "qa_bug_fix_workspace_id_id_key" ON "qa_bug_fix"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_bug_fix_bug_report_id_round_key" ON "qa_bug_fix"("bug_report_id", "round");

-- CreateIndex
CREATE INDEX "qa_bug_fix_workspace_id_bug_report_id_idx" ON "qa_bug_fix"("workspace_id", "bug_report_id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_bug_activity_workspace_id_id_key" ON "qa_bug_activity"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "qa_bug_activity_workspace_id_bug_report_id_created_at_idx" ON "qa_bug_activity"("workspace_id", "bug_report_id", "created_at");

-- AddForeignKey
ALTER TABLE "qa_bug_fix" ADD CONSTRAINT "qa_bug_fix_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_fix" ADD CONSTRAINT "qa_bug_fix_workspace_id_bug_report_id_fkey" FOREIGN KEY ("workspace_id", "bug_report_id") REFERENCES "qa_bug_report"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_fix" ADD CONSTRAINT "qa_bug_fix_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_fix" ADD CONSTRAINT "qa_bug_fix_fail_by_fkey" FOREIGN KEY ("fail_by") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_activity" ADD CONSTRAINT "qa_bug_activity_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_activity" ADD CONSTRAINT "qa_bug_activity_workspace_id_bug_report_id_fkey" FOREIGN KEY ("workspace_id", "bug_report_id") REFERENCES "qa_bug_report"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_activity" ADD CONSTRAINT "qa_bug_activity_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterEnum
ALTER TYPE "inbox_kind" ADD VALUE 'qa_bug_assigned';
ALTER TYPE "inbox_kind" ADD VALUE 'qa_bug_needs_repro';
ALTER TYPE "inbox_kind" ADD VALUE 'qa_bug_reverify';
ALTER TYPE "inbox_kind" ADD VALUE 'qa_bug_reopened';
ALTER TYPE "inbox_kind" ADD VALUE 'qa_bug_needs_assign';

-- AlterTable
ALTER TABLE "inbox_item" ADD COLUMN "bug_report_id" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "inbox_item_recipient_id_kind_bug_report_id_key" ON "inbox_item"("recipient_id", "kind", "bug_report_id");

-- AddForeignKey
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_workspace_id_bug_report_id_fkey" FOREIGN KEY ("workspace_id", "bug_report_id") REFERENCES "qa_bug_report"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 받은함 원천 칸에 bug_report_id를 더함, 같은 트랜잭션에서 더한 enum 값은 글자로 비교
ALTER TABLE "inbox_item" DROP CONSTRAINT "inbox_item_source_check";
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_source_check" CHECK (
    num_nonnulls("version_approval_id", "comment_message_id", "issue_id", "status_update_id", "qa_case_id", "bug_report_id") = 1
    AND ("kind"::text IN ('version_approved', 'version_approval_revoked')) = ("version_approval_id" IS NOT NULL)
    AND ("kind"::text = 'mention') = ("comment_message_id" IS NOT NULL)
    AND ("kind"::text = 'issue_assigned') = ("issue_id" IS NOT NULL)
    AND ("kind"::text = 'issue_handoff') = ("status_update_id" IS NOT NULL)
    AND ("kind"::text = 'qa_case_assigned') = ("qa_case_id" IS NOT NULL)
    AND ("kind"::text IN ('qa_bug_assigned', 'qa_bug_needs_repro', 'qa_bug_reverify', 'qa_bug_reopened', 'qa_bug_needs_assign')) = ("bug_report_id" IS NOT NULL)
);
