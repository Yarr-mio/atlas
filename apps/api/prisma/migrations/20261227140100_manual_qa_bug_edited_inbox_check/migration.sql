-- 받은함 원천 제약의 버그 리포트 종류에 qa_bug_edited를 더함, 나머지 조건 유지
ALTER TABLE "inbox_item" DROP CONSTRAINT "inbox_item_source_check";
ALTER TABLE "inbox_item" ADD CONSTRAINT "inbox_item_source_check" CHECK (
    num_nonnulls("version_approval_id", "comment_message_id", "issue_id", "status_update_id", "qa_case_id", "change_notice_id", "bug_report_id") = 1
    AND ("kind"::text IN ('version_approved', 'version_approval_revoked')) = ("version_approval_id" IS NOT NULL)
    AND ("comment_message_id" IS NULL OR "kind"::text = 'mention')
    AND ("kind"::text = 'issue_assigned') = ("issue_id" IS NOT NULL)
    AND ("kind"::text = 'issue_handoff') = ("status_update_id" IS NOT NULL)
    AND ("kind"::text IN ('qa_case_assigned', 'qa_case_completion', 'qa_case_returned')) = ("qa_case_id" IS NOT NULL)
    AND ("kind"::text IN ('plan_change', 'schedule_impact')) = ("change_notice_id" IS NOT NULL)
    AND ("bug_report_id" IS NULL OR "kind"::text IN ('qa_bug_assigned', 'qa_bug_needs_repro', 'qa_bug_reverify', 'qa_bug_reopened', 'qa_bug_needs_assign', 'qa_bug_on_hold', 'qa_bug_repro_supplied', 'qa_bug_reassigned', 'qa_bug_edited', 'mention'))
);
