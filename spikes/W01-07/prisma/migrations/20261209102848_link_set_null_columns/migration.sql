-- 복합 FK의 SET NULL은 workspace_id까지 NULL로 만들려다 실패한다(P2011).
-- PostgreSQL 15+의 컬럼 지정 SET NULL로 target_document_id만 비운다. Prisma 스키마로는 표현 불가.
ALTER TABLE "link" DROP CONSTRAINT "link_workspace_id_target_document_id_fkey";
ALTER TABLE "link" ADD CONSTRAINT "link_workspace_id_target_document_id_fkey"
  FOREIGN KEY ("workspace_id", "target_document_id") REFERENCES "document"("workspace_id", "id")
  ON DELETE SET NULL ("target_document_id") ON UPDATE CASCADE;
