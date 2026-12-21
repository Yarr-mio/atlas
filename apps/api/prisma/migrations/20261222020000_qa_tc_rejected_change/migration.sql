-- CreateTable
CREATE TABLE "qa_tc_rejected_change" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "qa_case_id" UUID NOT NULL,
    "workbook_id" UUID NOT NULL,
    "user_id" UUID,
    "actor_kind" "qa_tc_actor_kind" NOT NULL DEFAULT 'user',
    "via_grant_id" UUID,
    "request_id" UUID,
    "reason" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "state" BYTEA NOT NULL,
    "rejected_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "qa_tc_rejected_change_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qa_tc_rejected_change_item" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "rejected_change_id" UUID NOT NULL,
    "qa_case_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "sheet_id" TEXT,
    "row_id" TEXT,
    "column_id" TEXT,
    "target" TEXT NOT NULL,
    "field" TEXT,
    "change_type" TEXT NOT NULL,
    "before_value" JSONB,
    "after_value" JSONB,
    "fingerprint" TEXT NOT NULL,

    CONSTRAINT "qa_tc_rejected_change_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "qa_tc_rejected_change_workspace_id_id_key" ON "qa_tc_rejected_change"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_tc_rejected_change_workspace_id_qa_case_id_fingerprint_key" ON "qa_tc_rejected_change"("workspace_id", "qa_case_id", "fingerprint");

-- CreateIndex
CREATE INDEX "qa_tc_rejected_change_workspace_id_qa_case_id_rejected_at_idx" ON "qa_tc_rejected_change"("workspace_id", "qa_case_id", "rejected_at");

-- CreateIndex
CREATE UNIQUE INDEX "qa_tc_rejected_change_item_workspace_id_qa_case_id_fingerpri_key" ON "qa_tc_rejected_change_item"("workspace_id", "qa_case_id", "fingerprint");

-- CreateIndex
CREATE INDEX "qa_tc_rejected_change_item_workspace_id_rejected_change_id_idx" ON "qa_tc_rejected_change_item"("workspace_id", "rejected_change_id");

-- AddForeignKey
ALTER TABLE "qa_tc_rejected_change" ADD CONSTRAINT "qa_tc_rejected_change_workspace_id_workbook_id_fkey" FOREIGN KEY ("workspace_id", "workbook_id") REFERENCES "qa_tc_workbook"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_tc_rejected_change" ADD CONSTRAINT "qa_tc_rejected_change_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_tc_rejected_change_item" ADD CONSTRAINT "qa_tc_rejected_change_item_workspace_id_rejected_change_id_fkey" FOREIGN KEY ("workspace_id", "rejected_change_id") REFERENCES "qa_tc_rejected_change"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
