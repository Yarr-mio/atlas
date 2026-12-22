import { describe, expect, it } from 'vitest';
import {
  canSubmitIssue,
  createIssueBody,
  EMPTY_ISSUE_FORM,
} from '@/features/issues/lib/new-issue-form';

describe('새 이슈 창 값', () => {
  it('제목이 있어야 만들 수 있다', () => {
    expect(canSubmitIssue(EMPTY_ISSUE_FORM)).toBe(false);
    expect(canSubmitIssue({ ...EMPTY_ISSUE_FORM, title: '  ' })).toBe(false);
    expect(canSubmitIssue({ ...EMPTY_ISSUE_FORM, title: '재연결' })).toBe(true);
  });

  it('고르지 않은 라벨 · 상위는 비우고, 고른 것은 넣는다', () => {
    expect(
      createIssueBody({ ...EMPTY_ISSUE_FORM, title: ' 재연결 ' }),
    ).toMatchObject({ title: '재연결', labelIds: [], parentNumber: null });
    const labelId = crypto.randomUUID();
    expect(
      createIssueBody({
        ...EMPTY_ISSUE_FORM,
        title: 'x',
        labelId,
        parentNumber: '3',
      }),
    ).toMatchObject({ labelIds: [labelId], parentNumber: 3 });
  });
});
