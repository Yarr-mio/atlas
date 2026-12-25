-- CreateEnum
CREATE TYPE "qa_case_activity_type" AS ENUM ('completion_requested', 'completion_confirmed', 'completion_returned');

-- AlterEnum
ALTER TYPE "inbox_kind" ADD VALUE 'qa_case_completion';

-- CreateTable
CREATE TABLE "qa_case_activity" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "qa_case_id" UUID NOT NULL,
    "type" "qa_case_activity_type" NOT NULL,
    "actor_id" UUID NOT NULL,
    "memo" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "qa_case_activity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "qa_case_activity_workspace_id_id_key" ON "qa_case_activity"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "qa_case_activity_workspace_id_qa_case_id_created_at_idx" ON "qa_case_activity"("workspace_id", "qa_case_id", "created_at");

-- AddForeignKey
ALTER TABLE "qa_case_activity" ADD CONSTRAINT "qa_case_activity_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_case_activity" ADD CONSTRAINT "qa_case_activity_workspace_id_qa_case_id_fkey" FOREIGN KEY ("workspace_id", "qa_case_id") REFERENCES "qa_case"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_case_activity" ADD CONSTRAINT "qa_case_activity_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
