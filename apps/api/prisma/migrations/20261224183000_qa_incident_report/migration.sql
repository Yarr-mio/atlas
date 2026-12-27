-- CreateEnum
CREATE TYPE "qa_incident_type" AS ENUM ('report', 'retrospective');

-- AlterTable
ALTER TABLE "project" ADD COLUMN "incident_seq" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "qa_incident_report" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "seq" INTEGER NOT NULL,
    "type" "qa_incident_type" NOT NULL,
    "title" TEXT NOT NULL,
    "state" BYTEA NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "qa_incident_report_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "qa_incident_report_workspace_id_id_key" ON "qa_incident_report"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_incident_report_workspace_id_project_id_seq_key" ON "qa_incident_report"("workspace_id", "project_id", "seq");

-- AddForeignKey
ALTER TABLE "qa_incident_report" ADD CONSTRAINT "qa_incident_report_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_incident_report" ADD CONSTRAINT "qa_incident_report_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "project"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_incident_report" ADD CONSTRAINT "qa_incident_report_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
