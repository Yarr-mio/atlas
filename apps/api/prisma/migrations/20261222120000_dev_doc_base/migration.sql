-- CreateEnum
CREATE TYPE "repository_source" AS ENUM ('manual', 'github_app');

-- CreateEnum
CREATE TYPE "dev_branch_status" AS ENUM ('active', 'archived');

-- CreateEnum
CREATE TYPE "dev_doc_kind" AS ENUM ('markdown', 'api_spec', 'erd', 'architecture', 'environment');

-- CreateEnum
CREATE TYPE "dev_doc_category" AS ENUM ('design', 'plan', 'work_log', 'troubleshooting', 'adr');

-- CreateEnum
CREATE TYPE "document_variant" AS ENUM ('human', 'agent', 'structured');

-- AlterEnum
ALTER TYPE "document_type" ADD VALUE 'dev_doc';

-- AlterTable
ALTER TABLE "document" ADD COLUMN     "dev_doc_id" UUID,
ADD COLUMN     "variant" "document_variant";

-- CreateTable
CREATE TABLE "project_repository" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "owner" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "alias" TEXT NOT NULL,
    "source" "repository_source" NOT NULL DEFAULT 'manual',
    "installation_id" BIGINT,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "project_repository_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dev_branch" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "repository_id" UUID,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "dev_branch_status" NOT NULL DEFAULT 'active',
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "dev_branch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dev_branch_assignee" (
    "workspace_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "dev_branch_assignee_pkey" PRIMARY KEY ("branch_id","user_id")
);

-- CreateTable
CREATE TABLE "dev_doc" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "branch_id" UUID,
    "kind" "dev_doc_kind" NOT NULL DEFAULT 'markdown',
    "category" "dev_doc_category",
    "date" DATE,
    "slug" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "properties" JSONB NOT NULL DEFAULT '{}',
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "dev_doc_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dev_doc_assignee" (
    "workspace_id" UUID NOT NULL,
    "dev_doc_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "dev_doc_assignee_pkey" PRIMARY KEY ("dev_doc_id","user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "project_repository_workspace_id_id_key" ON "project_repository"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "project_repository_project_id_owner_name_key" ON "project_repository"("project_id", "owner", "name") WHERE (deleted_at IS NULL);

-- CreateIndex
CREATE UNIQUE INDEX "project_repository_project_id_alias_key" ON "project_repository"("project_id", "alias") WHERE (deleted_at IS NULL);

-- CreateIndex
CREATE UNIQUE INDEX "dev_branch_workspace_id_id_key" ON "dev_branch"("workspace_id", "id");

-- CreateIndex
-- 손으로 고침 (R-8): 레포 없음 폴더끼리도 같은 slug는 하나 (Prisma가 NULLS NOT DISTINCT를 표현하지 못함)
CREATE UNIQUE INDEX "dev_branch_project_id_repository_id_slug_key" ON "dev_branch"("project_id", "repository_id", "slug") NULLS NOT DISTINCT;

-- CreateIndex
CREATE INDEX "dev_branch_assignee_workspace_id_user_id_idx" ON "dev_branch_assignee"("workspace_id", "user_id");

-- CreateIndex
CREATE INDEX "dev_doc_workspace_id_project_id_branch_id_idx" ON "dev_doc"("workspace_id", "project_id", "branch_id");

-- CreateIndex
CREATE UNIQUE INDEX "dev_doc_workspace_id_id_key" ON "dev_doc"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "dev_doc_project_id_file_name_key" ON "dev_doc"("project_id", "file_name") WHERE (deleted_at IS NULL);

-- CreateIndex
CREATE UNIQUE INDEX "dev_doc_project_id_kind_key" ON "dev_doc"("project_id", "kind") WHERE (kind <> 'markdown');

-- CreateIndex
CREATE INDEX "dev_doc_assignee_workspace_id_user_id_idx" ON "dev_doc_assignee"("workspace_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "document_dev_doc_id_variant_key" ON "document"("dev_doc_id", "variant");

-- AddForeignKey
ALTER TABLE "document" ADD CONSTRAINT "document_workspace_id_dev_doc_id_fkey" FOREIGN KEY ("workspace_id", "dev_doc_id") REFERENCES "dev_doc"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_repository" ADD CONSTRAINT "project_repository_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_repository" ADD CONSTRAINT "project_repository_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "project"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_repository" ADD CONSTRAINT "project_repository_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_branch" ADD CONSTRAINT "dev_branch_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_branch" ADD CONSTRAINT "dev_branch_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "project"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_branch" ADD CONSTRAINT "dev_branch_workspace_id_repository_id_fkey" FOREIGN KEY ("workspace_id", "repository_id") REFERENCES "project_repository"("workspace_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_branch" ADD CONSTRAINT "dev_branch_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_branch_assignee" ADD CONSTRAINT "dev_branch_assignee_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_branch_assignee" ADD CONSTRAINT "dev_branch_assignee_workspace_id_branch_id_fkey" FOREIGN KEY ("workspace_id", "branch_id") REFERENCES "dev_branch"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_branch_assignee" ADD CONSTRAINT "dev_branch_assignee_workspace_id_user_id_fkey" FOREIGN KEY ("workspace_id", "user_id") REFERENCES "workspace_member"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_doc" ADD CONSTRAINT "dev_doc_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_doc" ADD CONSTRAINT "dev_doc_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "project"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_doc" ADD CONSTRAINT "dev_doc_workspace_id_branch_id_fkey" FOREIGN KEY ("workspace_id", "branch_id") REFERENCES "dev_branch"("workspace_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_doc" ADD CONSTRAINT "dev_doc_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_doc_assignee" ADD CONSTRAINT "dev_doc_assignee_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_doc_assignee" ADD CONSTRAINT "dev_doc_assignee_workspace_id_dev_doc_id_fkey" FOREIGN KEY ("workspace_id", "dev_doc_id") REFERENCES "dev_doc"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_doc_assignee" ADD CONSTRAINT "dev_doc_assignee_workspace_id_user_id_fkey" FOREIGN KEY ("workspace_id", "user_id") REFERENCES "workspace_member"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- 손으로 추가 (R-8): Prisma 스키마로 표현하지 못하는 CHECK
-- 카테고리는 브랜치 폴더 문서만(D-2)
ALTER TABLE "dev_doc" ADD CONSTRAINT "dev_doc_category_check" CHECK (("branch_id" IS NULL) = ("category" IS NULL));

-- 개발 문서 본문만 dev_doc_id · variant를 가진다. 새 enum 값은 같은 트랜잭션에서 못 쓰므로 text로 견준다
ALTER TABLE "document" ADD CONSTRAINT "document_dev_doc_check" CHECK (
  ("type"::text = 'dev_doc') = ("dev_doc_id" IS NOT NULL)
  AND ("dev_doc_id" IS NULL) = ("variant" IS NULL)
);
