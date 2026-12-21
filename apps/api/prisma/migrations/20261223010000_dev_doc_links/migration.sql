-- 개발 문서 위키링크 투영 · 외부 링크(W11-05, D-5 · D-6)

-- CreateEnum
CREATE TYPE "dev_doc_external_link_kind" AS ENUM ('github_pr', 'github_issue');

-- CreateTable
CREATE TABLE "dev_doc_link" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "source_document_id" UUID NOT NULL,
    "target_name" TEXT NOT NULL,
    "heading" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "dev_doc_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dev_doc_external_link" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "dev_doc_id" UUID NOT NULL,
    "kind" "dev_doc_external_link_kind" NOT NULL,
    "url" TEXT NOT NULL,
    "repository" TEXT NOT NULL,
    "project_repository_id" UUID,
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "state" TEXT,
    "synced_at" TIMESTAMPTZ,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dev_doc_external_link_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "dev_doc_link_workspace_id_target_name_idx" ON "dev_doc_link"("workspace_id", "target_name");

-- CreateIndex
CREATE UNIQUE INDEX "dev_doc_link_workspace_id_id_key" ON "dev_doc_link"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "dev_doc_link_source_document_id_target_name_heading_key" ON "dev_doc_link"("source_document_id", "target_name", "heading");

-- CreateIndex
CREATE UNIQUE INDEX "dev_doc_external_link_workspace_id_id_key" ON "dev_doc_external_link"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "dev_doc_external_link_dev_doc_id_url_key" ON "dev_doc_external_link"("dev_doc_id", "url");

-- AddForeignKey
ALTER TABLE "dev_doc_link" ADD CONSTRAINT "dev_doc_link_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_doc_link" ADD CONSTRAINT "dev_doc_link_workspace_id_source_document_id_fkey" FOREIGN KEY ("workspace_id", "source_document_id") REFERENCES "document"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_doc_external_link" ADD CONSTRAINT "dev_doc_external_link_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_doc_external_link" ADD CONSTRAINT "dev_doc_external_link_workspace_id_dev_doc_id_fkey" FOREIGN KEY ("workspace_id", "dev_doc_id") REFERENCES "dev_doc"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_doc_external_link" ADD CONSTRAINT "dev_doc_external_link_workspace_id_project_repository_id_fkey" FOREIGN KEY ("workspace_id", "project_repository_id") REFERENCES "project_repository"("workspace_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dev_doc_external_link" ADD CONSTRAINT "dev_doc_external_link_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

