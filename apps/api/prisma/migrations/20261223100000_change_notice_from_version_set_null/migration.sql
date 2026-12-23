-- 앞 버전이 적힌 알림이 있어도 기획 문서 · 프로젝트를 지울 수 있게 한다(NO ACTION은 뒤 버전의 CASCADE보다 먼저 막는다).
-- 복합 FK의 SET NULL은 앞 버전 칸만 비운다(PG15+). Prisma가 다시 만들면 칸 지정이 사라지니 검토할 것
-- DropForeignKey
ALTER TABLE "change_notice" DROP CONSTRAINT "change_notice_workspace_id_from_version_id_fkey";

-- AddForeignKey
ALTER TABLE "change_notice" ADD CONSTRAINT "change_notice_workspace_id_from_version_id_fkey" FOREIGN KEY ("workspace_id", "from_version_id") REFERENCES "document_version"("workspace_id", "id") ON DELETE SET NULL ("from_version_id") ON UPDATE CASCADE;
