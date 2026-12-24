import { InboxKind } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { INBOX_SOURCE, inboxSourceData } from '@/modules/inbox/inbox-source.ts';

const SOURCE_ID = '0193f6b0-0000-7000-8000-000000000001';

describe('kind ↔ 원천 칸 (알림 노트 5절)', () => {
  it('승인 · 승인 취소는 version_approval을 가리킨다', () => {
    expect(INBOX_SOURCE[InboxKind.enum.version_approved]).toBe(
      'versionApprovalId',
    );
    expect(INBOX_SOURCE[InboxKind.enum.version_approval_revoked]).toBe(
      'versionApprovalId',
    );
  });

  it('멘션은 comment_message를 가리킨다', () => {
    expect(INBOX_SOURCE[InboxKind.enum.mention]).toBe('commentMessageId');
    expect(INBOX_SOURCE[InboxKind.enum.issue_assigned]).toBe('issueId');
    expect(INBOX_SOURCE[InboxKind.enum.issue_handoff]).toBe('statusUpdateId');
    expect(INBOX_SOURCE[InboxKind.enum.qa_case_assigned]).toBe('qaCaseId');
    expect(INBOX_SOURCE[InboxKind.enum.qa_bug_assigned]).toBe('bugReportId');
  });

  it('기획 변경 · 일정 영향은 change_notice를 가리킨다', () => {
    expect(INBOX_SOURCE[InboxKind.enum.plan_change]).toBe('changeNoticeId');
    expect(INBOX_SOURCE[InboxKind.enum.schedule_impact]).toBe('changeNoticeId');
  });

  it('쓰기 입력은 kind의 원천 칸 하나만 채운다', () => {
    for (const kind of InboxKind.options) {
      expect(inboxSourceData(kind, SOURCE_ID)).toEqual({
        [INBOX_SOURCE[kind]]: SOURCE_ID,
      });
    }
  });
});
