-- 바로 반영된 에이전트 변경의 역연산(W14-04, 기획·개발 문서 공용)
CREATE TABLE "document_change_inverse" (
    "change_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "inverse_ops_json" JSONB NOT NULL,
    "reverted_by" UUID,
    "reverted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_change_inverse_pkey" PRIMARY KEY ("change_id")
);

CREATE UNIQUE INDEX "document_change_inverse_workspace_id_change_id_key"
    ON "document_change_inverse"("workspace_id", "change_id");

CREATE INDEX "document_change_inverse_workspace_id_document_id_idx"
    ON "document_change_inverse"("workspace_id", "document_id");

ALTER TABLE "document_change_inverse"
    ADD CONSTRAINT "document_change_inverse_workspace_id_fkey"
    FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "document_change_inverse"
    ADD CONSTRAINT "document_change_inverse_workspace_id_change_id_fkey"
    FOREIGN KEY ("workspace_id", "change_id") REFERENCES "document_change"("workspace_id", "id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "document_change_inverse"
    ADD CONSTRAINT "document_change_inverse_workspace_id_document_id_fkey"
    FOREIGN KEY ("workspace_id", "document_id") REFERENCES "document"("workspace_id", "id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "document_change_inverse"
    ADD CONSTRAINT "document_change_inverse_reverted_by_fkey"
    FOREIGN KEY ("reverted_by") REFERENCES "user"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
