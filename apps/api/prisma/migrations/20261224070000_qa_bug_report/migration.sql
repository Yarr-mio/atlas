-- AlterTable
ALTER TABLE "project" ADD COLUMN "bug_seq" INTEGER NOT NULL DEFAULT 0;

-- CreateEnum
CREATE TYPE "qa_bug_kind" AS ENUM ('bug', 'improvement', 'incident');

-- CreateEnum
CREATE TYPE "qa_bug_severity" AS ENUM ('critical', 'major', 'minor', 'improvement');

-- CreateEnum
CREATE TYPE "qa_bug_status" AS ENUM ('drafting', 'needs_repro', 'awaiting_fix', 'fixing', 'awaiting_reverify', 'done', 'on_hold');

-- CreateEnum
CREATE TYPE "qa_bug_environment" AS ENUM ('dev', 'stg', 'prod');

-- CreateEnum
CREATE TYPE "qa_bug_owner_part" AS ENUM ('frontend', 'backend', 'infra', 'design', 'planning');

-- CreateEnum
CREATE TYPE "qa_bug_repro" AS ENUM ('always', 'intermittent', 'once');

-- CreateEnum
CREATE TYPE "qa_bug_link_kind" AS ENUM ('tc', 'planning', 'dev_doc', 'branch', 'github_pr');

-- CreateTable
CREATE TABLE "qa_bug_report" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "seq" INTEGER NOT NULL,
    "kind" "qa_bug_kind" NOT NULL,
    "title" TEXT NOT NULL,
    "feature_area" TEXT,
    "severity" "qa_bug_severity",
    "environment" "qa_bug_environment",
    "owner_part" "qa_bug_owner_part",
    "status" "qa_bug_status" NOT NULL DEFAULT 'drafting',
    "reopened" BOOLEAN NOT NULL DEFAULT false,
    "qa_case_id" UUID,
    "qa_case_seq" INTEGER,
    "device_info" TEXT,
    "repro" "qa_bug_repro",
    "repro_steps" TEXT,
    "expected_result" TEXT,
    "actual_result" TEXT,
    "current_ui" TEXT,
    "expected_after" TEXT,
    "wanted_change" TEXT,
    "request_reason" TEXT,
    "keep_impact" TEXT,
    "symptom" TEXT,
    "impact_scope" TEXT,
    "follow_up" TEXT,
    "urgent_action" TEXT,
    "root_action" TEXT,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "qa_bug_report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qa_bug_report_link" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "bug_report_id" UUID NOT NULL,
    "kind" "qa_bug_link_kind" NOT NULL,
    "pos" INTEGER NOT NULL,
    "qa_case_id" UUID,
    "sheet_id" UUID,
    "row_id" UUID,
    "tc_number" TEXT,
    "tc_name" TEXT,
    "document_id" UUID,
    "item_key" UUID,
    "dev_doc_id" UUID,
    "dev_branch_id" UUID,
    "github_url" TEXT,
    "label" TEXT NOT NULL,

    CONSTRAINT "qa_bug_report_link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qa_bug_report_attachment" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "bug_report_id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "pos" INTEGER NOT NULL,

    CONSTRAINT "qa_bug_report_attachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "qa_bug_report_workspace_id_id_key" ON "qa_bug_report"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_bug_report_workspace_id_project_id_seq_key" ON "qa_bug_report"("workspace_id", "project_id", "seq");

-- CreateIndex
CREATE INDEX "qa_bug_report_workspace_id_project_id_status_idx" ON "qa_bug_report"("workspace_id", "project_id", "status");

-- CreateIndex
CREATE INDEX "qa_bug_report_workspace_id_qa_case_id_idx" ON "qa_bug_report"("workspace_id", "qa_case_id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_bug_report_link_workspace_id_id_key" ON "qa_bug_report_link"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "qa_bug_report_link_workspace_id_bug_report_id_idx" ON "qa_bug_report_link"("workspace_id", "bug_report_id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_bug_report_attachment_workspace_id_id_key" ON "qa_bug_report_attachment"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_bug_report_attachment_bug_report_id_asset_id_key" ON "qa_bug_report_attachment"("bug_report_id", "asset_id");

-- CreateIndex
CREATE INDEX "qa_bug_report_attachment_workspace_id_asset_id_idx" ON "qa_bug_report_attachment"("workspace_id", "asset_id");

-- AddForeignKey
ALTER TABLE "qa_bug_report" ADD CONSTRAINT "qa_bug_report_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_report" ADD CONSTRAINT "qa_bug_report_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "project"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_report" ADD CONSTRAINT "qa_bug_report_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_report_link" ADD CONSTRAINT "qa_bug_report_link_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_report_link" ADD CONSTRAINT "qa_bug_report_link_workspace_id_bug_report_id_fkey" FOREIGN KEY ("workspace_id", "bug_report_id") REFERENCES "qa_bug_report"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_report_attachment" ADD CONSTRAINT "qa_bug_report_attachment_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_report_attachment" ADD CONSTRAINT "qa_bug_report_attachment_workspace_id_bug_report_id_fkey" FOREIGN KEY ("workspace_id", "bug_report_id") REFERENCES "qa_bug_report"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_bug_report_attachment" ADD CONSTRAINT "qa_bug_report_attachment_workspace_id_asset_id_fkey" FOREIGN KEY ("workspace_id", "asset_id") REFERENCES "asset"("workspace_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
