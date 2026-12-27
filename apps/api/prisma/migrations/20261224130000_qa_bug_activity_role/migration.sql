-- CreateEnum
CREATE TYPE "qa_bug_activity_role" AS ENUM ('qa', 'developer');

-- AlterTable
ALTER TABLE "qa_bug_activity" ADD COLUMN "role" "qa_bug_activity_role";

-- 기존 기록 중 시스템 문장과 일치하는 QA 행동
UPDATE "qa_bug_activity" SET "role" = 'qa'
WHERE "body" IN (
    '리포트를 올렸습니다',
    '연결 TC 행이 없어 리포트만 완료함',
    '재검증을 통과했습니다 · DEV',
    '재검증을 통과했습니다 · STG',
    '재검증을 통과했습니다 · PROD'
  )
  OR ("via" IN ('DEV', 'STG', 'PROD') AND "body" LIKE '재검증 실패 · %')
  OR "detail"->>'type' IN ('supplement', 'resubmit');

-- 기존 기록 중 시스템 문장이나 수정 회차와 일치하는 개발 행동
UPDATE "qa_bug_activity" AS "a" SET "role" = 'developer'
WHERE "a"."body" = '수정을 시작했습니다'
  OR "a"."detail"->>'type' = 'repro_request'
  OR EXISTS (
    SELECT 1 FROM "qa_bug_fix" AS "f"
    WHERE "f"."workspace_id" = "a"."workspace_id"
      AND "f"."bug_report_id" = "a"."bug_report_id"
      AND "f"."created_by" = "a"."actor_id"
      AND (
        starts_with("a"."body", '수정함 · ' || "f"."round" || '차 ')
        OR starts_with("a"."body", '근본 조치를 기록했습니다 · ' || "f"."round" || '차 ')
      )
  );

-- 보고한 사람이 아닌 긴급 조치는 담당 개발자의 행동
UPDATE "qa_bug_activity" AS "a" SET "role" = 'developer'
FROM "qa_bug_report" AS "r"
WHERE "r"."workspace_id" = "a"."workspace_id"
  AND "r"."id" = "a"."bug_report_id"
  AND "a"."detail"->>'type' = 'urgent_action'
  AND "a"."actor_id" <> "r"."created_by";
