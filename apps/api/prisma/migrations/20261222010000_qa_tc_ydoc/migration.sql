-- AlterTable
ALTER TABLE "qa_tc_workbook" ADD COLUMN "state" BYTEA,
ADD COLUMN "created_by" UUID;

-- 기존 행의 최초 등록자, 기존 마지막 수정자로 채움
UPDATE "qa_tc_workbook" SET "created_by" = "updated_by" WHERE "created_by" IS NULL;

-- AddForeignKey
ALTER TABLE "qa_tc_workbook" ADD CONSTRAINT "qa_tc_workbook_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "qa_tc_change" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "qa_case_id" UUID NOT NULL,
    "workbook_id" UUID NOT NULL,
    "user_id" UUID,
    "actor_kind" "qa_tc_actor_kind" NOT NULL DEFAULT 'user',
    "via_grant_id" UUID,
    "request_id" UUID,
    "changed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "qa_tc_change_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qa_tc_change_item" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "change_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "sheet_id" UUID,
    "row_id" UUID,
    "column_id" UUID,
    "target" TEXT NOT NULL,
    "field" TEXT,
    "change_type" TEXT NOT NULL,
    "before_value" JSONB,
    "after_value" JSONB,

    CONSTRAINT "qa_tc_change_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "qa_tc_change_workspace_id_id_key" ON "qa_tc_change"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "qa_tc_change_workspace_id_qa_case_id_changed_at_idx" ON "qa_tc_change"("workspace_id", "qa_case_id", "changed_at");

-- CreateIndex
CREATE INDEX "qa_tc_change_item_workspace_id_change_id_idx" ON "qa_tc_change_item"("workspace_id", "change_id");

-- AddForeignKey
ALTER TABLE "qa_tc_change" ADD CONSTRAINT "qa_tc_change_workspace_id_workbook_id_fkey" FOREIGN KEY ("workspace_id", "workbook_id") REFERENCES "qa_tc_workbook"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_tc_change" ADD CONSTRAINT "qa_tc_change_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_tc_change_item" ADD CONSTRAINT "qa_tc_change_item_workspace_id_change_id_fkey" FOREIGN KEY ("workspace_id", "change_id") REFERENCES "qa_tc_change"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
