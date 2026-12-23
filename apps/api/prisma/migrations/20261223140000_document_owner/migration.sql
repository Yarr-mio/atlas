-- 기획 담당(CD-1 · CD-2). 만든 사람(created_by)은 기록으로 그대로 둔다
-- AlterTable
ALTER TABLE "document" ADD COLUMN     "owner_id" UUID;

-- CreateIndex
CREATE INDEX "document_workspace_id_owner_id_idx" ON "document"("workspace_id", "owner_id");

-- 담당이 팀에서 빠지면 담당 칸만 비운다(PG15+). Prisma가 다시 만들면 칸 지정이 사라지니 검토할 것
-- AddForeignKey
ALTER TABLE "document" ADD CONSTRAINT "document_workspace_id_owner_id_fkey" FOREIGN KEY ("workspace_id", "owner_id") REFERENCES "workspace_member"("workspace_id", "user_id") ON DELETE SET NULL ("owner_id") ON UPDATE CASCADE;

-- 이미 있는 기획 문서의 담당은 만든 사람. 팀에서 이미 빠졌으면 비워 둔다
UPDATE "document" SET "owner_id" = "created_by"
WHERE "type" <> 'dev_doc'
  AND EXISTS (
    SELECT 1 FROM "workspace_member" "m"
    WHERE "m"."workspace_id" = "document"."workspace_id" AND "m"."user_id" = "document"."created_by"
  );
