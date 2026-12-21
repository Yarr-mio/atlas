-- CreateTable
CREATE TABLE "qa_tc_workbook" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "qa_case_id" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "content" JSONB NOT NULL,
    "updated_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "qa_tc_workbook_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "qa_tc_lock" (
    "workspace_id" UUID NOT NULL,
    "qa_case_id" UUID NOT NULL,
    "holder_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "qa_tc_lock_pkey" PRIMARY KEY ("workspace_id","qa_case_id")
);

-- CreateTable
CREATE TABLE "qa_tc_request" (
    "workspace_id" UUID NOT NULL,
    "qa_case_id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "result_version" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "qa_tc_request_pkey" PRIMARY KEY ("workspace_id","qa_case_id","request_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "qa_tc_workbook_qa_case_id_key" ON "qa_tc_workbook"("qa_case_id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_tc_workbook_workspace_id_id_key" ON "qa_tc_workbook"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_tc_workbook_workspace_id_qa_case_id_key" ON "qa_tc_workbook"("workspace_id", "qa_case_id");

-- CreateIndex
CREATE UNIQUE INDEX "qa_tc_lock_workspace_id_qa_case_id_key" ON "qa_tc_lock"("workspace_id", "qa_case_id");

-- CreateIndex
CREATE INDEX "qa_tc_lock_holder_id_idx" ON "qa_tc_lock"("holder_id");

-- AddForeignKey
ALTER TABLE "qa_tc_workbook" ADD CONSTRAINT "qa_tc_workbook_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_tc_workbook" ADD CONSTRAINT "qa_tc_workbook_workspace_id_qa_case_id_fkey" FOREIGN KEY ("workspace_id", "qa_case_id") REFERENCES "qa_case"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_tc_workbook" ADD CONSTRAINT "qa_tc_workbook_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_tc_lock" ADD CONSTRAINT "qa_tc_lock_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_tc_lock" ADD CONSTRAINT "qa_tc_lock_workspace_id_qa_case_id_fkey" FOREIGN KEY ("workspace_id", "qa_case_id") REFERENCES "qa_case"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_tc_lock" ADD CONSTRAINT "qa_tc_lock_holder_id_fkey" FOREIGN KEY ("holder_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_tc_request" ADD CONSTRAINT "qa_tc_request_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "qa_tc_request" ADD CONSTRAINT "qa_tc_request_workspace_id_qa_case_id_fkey" FOREIGN KEY ("workspace_id", "qa_case_id") REFERENCES "qa_case"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
