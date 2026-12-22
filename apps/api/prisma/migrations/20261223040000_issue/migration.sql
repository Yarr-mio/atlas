-- CreateEnum
CREATE TYPE "issue_status" AS ENUM ('backlog', 'todo', 'in_progress', 'in_review', 'done', 'canceled');

-- CreateEnum
CREATE TYPE "issue_priority" AS ENUM ('urgent', 'high', 'medium', 'low');

-- CreateEnum
CREATE TYPE "status_update_kind" AS ENUM ('start', 'progress', 'blocked', 'handoff', 'done', 'system');

-- CreateEnum
CREATE TYPE "issue_link_external_kind" AS ENUM ('github_pr', 'github_branch', 'url');

-- CreateEnum
CREATE TYPE "label_color" AS ENUM ('neutral', 'info', 'review', 'success', 'warning', 'danger');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "inbox_kind" ADD VALUE 'issue_assigned';
ALTER TYPE "inbox_kind" ADD VALUE 'issue_handoff';

-- AlterTable
ALTER TABLE "inbox_item" ADD COLUMN     "issue_id" UUID,
ADD COLUMN     "status_update_id" UUID;

-- AlterTable
ALTER TABLE "comment_thread" ADD COLUMN     "issue_id" UUID;

-- CreateTable
CREATE TABLE "issue" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "body_md" TEXT NOT NULL DEFAULT '',
    "status" "issue_status" NOT NULL DEFAULT 'todo',
    "blocked" BOOLEAN NOT NULL DEFAULT false,
    "blocked_reason" TEXT,
    "priority" "issue_priority" NOT NULL DEFAULT 'medium',
    "parent_id" UUID,
    "rank" TEXT COLLATE "C" NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "status_changed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "issue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "issue_assignee" (
    "workspace_id" UUID NOT NULL,
    "issue_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "issue_assignee_pkey" PRIMARY KEY ("issue_id","user_id")
);

-- CreateTable
CREATE TABLE "label" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "color" "label_color" NOT NULL DEFAULT 'neutral',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "label_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "issue_label" (
    "workspace_id" UUID NOT NULL,
    "issue_id" UUID NOT NULL,
    "label_id" UUID NOT NULL,

    CONSTRAINT "issue_label_pkey" PRIMARY KEY ("issue_id","label_id")
);

-- CreateTable
CREATE TABLE "status_update" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "issue_id" UUID NOT NULL,
    "actor_user_id" UUID,
    "via_grant_id" UUID,
    "kind" "status_update_kind" NOT NULL,
    "summary" TEXT NOT NULL,
    "next" TEXT,
    "blockers" TEXT,
    "branch" TEXT,
    "commit_sha" TEXT,
    "links" JSONB NOT NULL DEFAULT '[]',
    "status_from" "issue_status",
    "status_to" "issue_status",
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "status_update_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "issue_claim" (
    "workspace_id" UUID NOT NULL,
    "issue_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "via_grant_id" UUID,
    "branch" TEXT,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "issue_claim_pkey" PRIMARY KEY ("issue_id")
);

-- CreateTable
CREATE TABLE "issue_branch" (
    "workspace_id" UUID NOT NULL,
    "issue_id" UUID NOT NULL,
    "dev_branch_id" UUID NOT NULL,

    CONSTRAINT "issue_branch_pkey" PRIMARY KEY ("issue_id","dev_branch_id")
);

-- CreateTable
CREATE TABLE "issue_link" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "issue_id" UUID NOT NULL,
    "dev_doc_id" UUID,
    "anchor_id" UUID,
    "external_kind" "issue_link_external_kind",
    "url" TEXT,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "issue_link_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "issue_project_id_status_rank_idx" ON "issue"("project_id", "status", "rank");

-- CreateIndex
CREATE INDEX "issue_workspace_id_parent_id_idx" ON "issue"("workspace_id", "parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "issue_workspace_id_id_key" ON "issue"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "issue_project_id_number_key" ON "issue"("project_id", "number");

-- CreateIndex
CREATE INDEX "issue_assignee_workspace_id_user_id_idx" ON "issue_assignee"("workspace_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "label_workspace_id_id_key" ON "label"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "label_project_id_name_key" ON "label"("project_id", "name");

-- CreateIndex
CREATE INDEX "issue_label_workspace_id_label_id_idx" ON "issue_label"("workspace_id", "label_id");

-- CreateIndex
CREATE INDEX "status_update_issue_id_created_at_idx" ON "status_update"("issue_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "status_update_workspace_id_id_key" ON "status_update"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "issue_claim_workspace_id_user_id_idx" ON "issue_claim"("workspace_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "issue_claim_workspace_id_issue_id_key" ON "issue_claim"("workspace_id", "issue_id");

-- CreateIndex
CREATE INDEX "issue_branch_workspace_id_dev_branch_id_idx" ON "issue_branch"("workspace_id", "dev_branch_id");

-- CreateIndex
CREATE INDEX "issue_link_issue_id_idx" ON "issue_link"("issue_id");

-- CreateIndex
CREATE INDEX "issue_link_dev_doc_id_idx" ON "issue_link"("dev_doc_id");

-- CreateIndex
CREATE INDEX "issue_link_anchor_id_idx" ON "issue_link"("anchor_id");

-- CreateIndex
CREATE UNIQUE INDEX "issue_link_workspace_id_id_key" ON "issue_link"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "inbox_item_recipient_id_kind_issue_id_key" ON "inbox_item"("recipient_id", "kind", "issue_id");

-- CreateIndex
CREATE UNIQUE INDEX "inbox_item_recipient_id_kind_status_update_id_key" ON "inbox_item"("recipient_id", "kind", "status_update_id");

-- CreateIndex
CREATE INDEX "comment_thread_issue_id_idx" ON "comment_thread"("issue_id");

-- AddForeignKey
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_workspace_id_issue_id_fkey" FOREIGN KEY ("workspace_id", "issue_id") REFERENCES "issue"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_workspace_id_status_update_id_fkey" FOREIGN KEY ("workspace_id", "status_update_id") REFERENCES "status_update"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_thread" ADD CONSTRAINT "comment_thread_workspace_id_issue_id_fkey" FOREIGN KEY ("workspace_id", "issue_id") REFERENCES "issue"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue" ADD CONSTRAINT "issue_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue" ADD CONSTRAINT "issue_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "project"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue" ADD CONSTRAINT "issue_workspace_id_parent_id_fkey" FOREIGN KEY ("workspace_id", "parent_id") REFERENCES "issue"("workspace_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue" ADD CONSTRAINT "issue_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_assignee" ADD CONSTRAINT "issue_assignee_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_assignee" ADD CONSTRAINT "issue_assignee_workspace_id_issue_id_fkey" FOREIGN KEY ("workspace_id", "issue_id") REFERENCES "issue"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_assignee" ADD CONSTRAINT "issue_assignee_workspace_id_user_id_fkey" FOREIGN KEY ("workspace_id", "user_id") REFERENCES "workspace_member"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "label" ADD CONSTRAINT "label_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "label" ADD CONSTRAINT "label_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "project"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_label" ADD CONSTRAINT "issue_label_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_label" ADD CONSTRAINT "issue_label_workspace_id_issue_id_fkey" FOREIGN KEY ("workspace_id", "issue_id") REFERENCES "issue"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_label" ADD CONSTRAINT "issue_label_workspace_id_label_id_fkey" FOREIGN KEY ("workspace_id", "label_id") REFERENCES "label"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_update" ADD CONSTRAINT "status_update_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_update" ADD CONSTRAINT "status_update_workspace_id_issue_id_fkey" FOREIGN KEY ("workspace_id", "issue_id") REFERENCES "issue"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "status_update" ADD CONSTRAINT "status_update_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_claim" ADD CONSTRAINT "issue_claim_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_claim" ADD CONSTRAINT "issue_claim_workspace_id_issue_id_fkey" FOREIGN KEY ("workspace_id", "issue_id") REFERENCES "issue"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_claim" ADD CONSTRAINT "issue_claim_workspace_id_user_id_fkey" FOREIGN KEY ("workspace_id", "user_id") REFERENCES "workspace_member"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_branch" ADD CONSTRAINT "issue_branch_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_branch" ADD CONSTRAINT "issue_branch_workspace_id_issue_id_fkey" FOREIGN KEY ("workspace_id", "issue_id") REFERENCES "issue"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_branch" ADD CONSTRAINT "issue_branch_workspace_id_dev_branch_id_fkey" FOREIGN KEY ("workspace_id", "dev_branch_id") REFERENCES "dev_branch"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_link" ADD CONSTRAINT "issue_link_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_link" ADD CONSTRAINT "issue_link_workspace_id_issue_id_fkey" FOREIGN KEY ("workspace_id", "issue_id") REFERENCES "issue"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_link" ADD CONSTRAINT "issue_link_workspace_id_dev_doc_id_fkey" FOREIGN KEY ("workspace_id", "dev_doc_id") REFERENCES "dev_doc"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_link" ADD CONSTRAINT "issue_link_workspace_id_anchor_id_fkey" FOREIGN KEY ("workspace_id", "anchor_id") REFERENCES "anchor"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_link" ADD CONSTRAINT "issue_link_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;



-- 손으로 추가 (R-8): Prisma 스키마로 표현하지 못하는 CHECK

-- 대화의 대상은 문서 · 이슈 중 정확히 하나(ERD E-3)
ALTER TABLE "comment_thread" DROP CONSTRAINT "comment_thread_target_check";
ALTER TABLE "comment_thread" ADD CONSTRAINT "comment_thread_target_check" CHECK (num_nonnulls("document_id", "issue_id") = 1);

-- 이슈 링크 대상은 개발 문서 · anchor · 외부 중 정확히 하나, 외부면 URL이 있다(ERD E-3)
ALTER TABLE "issue_link" ADD CONSTRAINT "issue_link_target_check" CHECK (
    num_nonnulls("dev_doc_id", "anchor_id", "external_kind") = 1
    AND ("external_kind" IS NULL) = ("url" IS NULL)
);

-- 하위 이슈는 자기 자신을 상위로 둘 수 없다(1단계 제한은 서비스가 막는다)
ALTER TABLE "issue" ADD CONSTRAINT "issue_parent_check" CHECK ("parent_id" IS NULL OR "parent_id" <> "id");

-- 받은함 원천 칸에 issue_id(담당 지정) · status_update_id(인계)를 더한다(알림 노트). 같은 트랜잭션에서 더한 enum 값은 쓸 수 없어 글자로 비교한다
ALTER TABLE "inbox_item" DROP CONSTRAINT "inbox_item_source_check";
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_source_check" CHECK (
    num_nonnulls("version_approval_id", "comment_message_id", "issue_id", "status_update_id") = 1
    AND ("kind"::text IN ('version_approved', 'version_approval_revoked')) = ("version_approval_id" IS NOT NULL)
    AND ("kind"::text = 'mention') = ("comment_message_id" IS NOT NULL)
    AND ("kind"::text = 'issue_assigned') = ("issue_id" IS NOT NULL)
    AND ("kind"::text = 'issue_handoff') = ("status_update_id" IS NOT NULL)
);
