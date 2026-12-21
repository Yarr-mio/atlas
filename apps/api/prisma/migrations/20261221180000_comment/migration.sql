-- CreateEnum
CREATE TYPE "comment_thread_status" AS ENUM ('open', 'resolved');

-- AlterEnum
ALTER TYPE "inbox_kind" ADD VALUE 'mention';

-- AlterTable
ALTER TABLE "inbox_item" ADD COLUMN     "comment_message_id" UUID;

-- CreateTable
CREATE TABLE "comment_thread" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "document_id" UUID,
    "anchor_id" UUID,
    "rel_position" BYTEA,
    "status" "comment_thread_status" NOT NULL DEFAULT 'open',
    "resolved_by" UUID,
    "resolved_at" TIMESTAMPTZ,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "comment_thread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comment_message" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "thread_id" UUID NOT NULL,
    "author_id" UUID NOT NULL,
    "via_grant_id" UUID,
    "body_md" TEXT NOT NULL,
    "edited_at" TIMESTAMPTZ,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "comment_message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mention" (
    "workspace_id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "mention_pkey" PRIMARY KEY ("message_id","user_id")
);

-- CreateIndex
CREATE INDEX "comment_thread_document_id_idx" ON "comment_thread"("document_id");

-- CreateIndex
CREATE UNIQUE INDEX "comment_thread_workspace_id_id_key" ON "comment_thread"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "comment_message_thread_id_created_at_idx" ON "comment_message"("thread_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "comment_message_workspace_id_id_key" ON "comment_message"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "mention_workspace_id_user_id_idx" ON "mention"("workspace_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "inbox_item_recipient_id_kind_comment_message_id_key" ON "inbox_item"("recipient_id", "kind", "comment_message_id");

-- AddForeignKey
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_workspace_id_comment_message_id_fkey" FOREIGN KEY ("workspace_id", "comment_message_id") REFERENCES "comment_message"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_thread" ADD CONSTRAINT "comment_thread_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_thread" ADD CONSTRAINT "comment_thread_workspace_id_document_id_fkey" FOREIGN KEY ("workspace_id", "document_id") REFERENCES "document"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_thread" ADD CONSTRAINT "comment_thread_workspace_id_anchor_id_fkey" FOREIGN KEY ("workspace_id", "anchor_id") REFERENCES "anchor"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_thread" ADD CONSTRAINT "comment_thread_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_thread" ADD CONSTRAINT "comment_thread_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_message" ADD CONSTRAINT "comment_message_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_message" ADD CONSTRAINT "comment_message_workspace_id_thread_id_fkey" FOREIGN KEY ("workspace_id", "thread_id") REFERENCES "comment_thread"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_message" ADD CONSTRAINT "comment_message_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mention" ADD CONSTRAINT "mention_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mention" ADD CONSTRAINT "mention_workspace_id_message_id_fkey" FOREIGN KEY ("workspace_id", "message_id") REFERENCES "comment_message"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mention" ADD CONSTRAINT "mention_workspace_id_user_id_fkey" FOREIGN KEY ("workspace_id", "user_id") REFERENCES "workspace_member"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- 손으로 추가 (R-8): 대화의 대상은 정확히 하나(ERD E-3). 이슈(issue_id, W13)를 더할 때 num_nonnulls를 넓힌다
ALTER TABLE "comment_thread" ADD CONSTRAINT "comment_thread_target_check" CHECK (num_nonnulls("document_id") = 1);

-- 받은함 원천 칸에 comment_message_id(멘션)를 더한다(알림 노트 5절). 같은 트랜잭션에서 더한 enum 값은 쓸 수 없어 글자로 비교한다
ALTER TABLE "inbox_item" DROP CONSTRAINT "inbox_item_source_check";
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_source_check" CHECK (
    num_nonnulls("version_approval_id", "comment_message_id") = 1
    AND ("kind"::text IN ('version_approved', 'version_approval_revoked')) = ("version_approval_id" IS NOT NULL)
    AND ("kind"::text = 'mention') = ("comment_message_id" IS NOT NULL)
);
