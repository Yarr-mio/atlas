-- AlterEnum
ALTER TYPE "inbox_kind" ADD VALUE 'qa_bug_repro_supplied';

-- AlterTable
ALTER TABLE "qa_bug_activity" ADD COLUMN "detail" JSONB;

-- AlterTable
ALTER TABLE "qa_bug_fix" ADD COLUMN "verifier_id" UUID;

-- AddForeignKey
ALTER TABLE "qa_bug_fix" ADD CONSTRAINT "qa_bug_fix_verifier_id_fkey" FOREIGN KEY ("verifier_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
