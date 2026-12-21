-- CreateEnum
CREATE TYPE "inbox_kind" AS ENUM ('version_approved', 'version_approval_revoked');

-- CreateTable
CREATE TABLE "inbox_item" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "kind" "inbox_kind" NOT NULL,
    "actor_id" UUID,
    "via_grant_id" UUID,
    "version_approval_id" UUID,
    "resolved_at" TIMESTAMPTZ,
    "email_required" BOOLEAN NOT NULL DEFAULT false,
    "email_sent_at" TIMESTAMPTZ,
    "email_error" TEXT,
    "email_attempts" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "inbox_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inbox_item_recipient_id_resolved_at_created_at_idx" ON "inbox_item"("recipient_id", "resolved_at", "created_at" DESC);

-- CreateIndex
CREATE INDEX "inbox_item_email_pending_idx" ON "inbox_item"("email_required", "email_sent_at") WHERE (email_required AND email_sent_at IS NULL);

-- CreateIndex
CREATE UNIQUE INDEX "inbox_item_workspace_id_id_key" ON "inbox_item"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "inbox_item_recipient_id_kind_version_approval_id_key" ON "inbox_item"("recipient_id", "kind", "version_approval_id");

-- AddForeignKey
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_workspace_id_recipient_id_fkey" FOREIGN KEY ("workspace_id", "recipient_id") REFERENCES "workspace_member"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_workspace_id_version_approval_id_fkey" FOREIGN KEY ("workspace_id", "version_approval_id") REFERENCES "version_approval"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;


-- 손으로 추가 (R-8): kind에 맞는 원천 칸 정확히 하나 (알림 노트 5절 · ERD E-3). 원천 칸을 더하는 작업이 num_nonnulls와 조건을 함께 넓힌다
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_source_check" CHECK (
    num_nonnulls("version_approval_id") = 1
    AND ("kind" IN ('version_approved', 'version_approval_revoked')) = ("version_approval_id" IS NOT NULL)
);
