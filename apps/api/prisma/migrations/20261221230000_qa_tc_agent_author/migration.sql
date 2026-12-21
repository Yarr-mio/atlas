-- CreateEnum
CREATE TYPE "qa_tc_actor_kind" AS ENUM ('user', 'agent');

-- AlterTable
ALTER TABLE "qa_tc_workbook" ADD COLUMN "updated_actor_kind" "qa_tc_actor_kind" NOT NULL DEFAULT 'user',
ADD COLUMN "updated_via_grant_id" UUID;

-- AlterTable
ALTER TABLE "qa_tc_request" ADD COLUMN "user_id" UUID,
ADD COLUMN "actor_kind" "qa_tc_actor_kind" NOT NULL DEFAULT 'user',
ADD COLUMN "via_grant_id" UUID;
