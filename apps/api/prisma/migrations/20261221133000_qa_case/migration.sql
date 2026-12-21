-- AlterTable
ALTER TABLE "project" ADD COLUMN     "qa_seq" INTEGER NOT NULL DEFAULT 0;

-- CreateEnum
CREATE TYPE "qa_case_scale" AS ENUM ('full', 'light');

-- CreateEnum
CREATE TYPE "qa_case_status" AS ENUM ('preparing', 'first_test', 'second_test', 'awaiting_confirmation', 'done');

-- CreateTable
CREATE TABLE "qa_case" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "seq" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "scale" "qa_case_scale" NOT NULL DEFAULT 'full',
    "status" "qa_case_status" NOT NULL DEFAULT 'preparing',
    "due_on" DATE,
    "build" TEXT,
    "refs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "qa_case_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qa_case_assignee" (
    "workspace_id" UUID NOT NULL,
    "qa_case_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "qa_case_assignee_pkey" PRIMARY KEY ("qa_case_id","user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "qa_case_workspace_id_id_key" ON "qa_case"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_case_workspace_id_project_id_seq_key" ON "qa_case"("workspace_id", "project_id", "seq");

-- CreateIndex
CREATE INDEX "qa_case_workspace_id_project_id_idx" ON "qa_case"("workspace_id", "project_id");

-- CreateIndex
CREATE INDEX "qa_case_assignee_workspace_id_user_id_idx" ON "qa_case_assignee"("workspace_id", "user_id");

-- AddForeignKey
ALTER TABLE "qa_case" ADD CONSTRAINT "qa_case_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_case" ADD CONSTRAINT "qa_case_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "project"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_case" ADD CONSTRAINT "qa_case_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_case_assignee" ADD CONSTRAINT "qa_case_assignee_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_case_assignee" ADD CONSTRAINT "qa_case_assignee_workspace_id_qa_case_id_fkey" FOREIGN KEY ("workspace_id", "qa_case_id") REFERENCES "qa_case"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_case_assignee" ADD CONSTRAINT "qa_case_assignee_workspace_id_user_id_fkey" FOREIGN KEY ("workspace_id", "user_id") REFERENCES "workspace_member"("workspace_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;
