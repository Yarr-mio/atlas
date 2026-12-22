import { describe, expect, it } from 'vitest';
import {
  canSubmitIssue,
  createIssueBody,
  EMPTY_ISSUE_FORM,
  pickedSummary,
  withLink,
  withoutLink,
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
        labelIds: [labelId],
        parentNumber: 3,
      }),
    ).toMatchObject({ labelIds: [labelId], parentNumber: 3 });
  });

  it('이을 것은 같은 대상을 한 번만 담고, 만들기 본문에는 넣지 않는다', () => {
    const link = {
      target: { kind: 'dev_doc' as const, devDocId: crypto.randomUUID() },
      label: 'ERD',
    };
    const form = withLink(withLink(EMPTY_ISSUE_FORM, link), { ...link });
    expect(form.links).toEqual([link]);
    expect(createIssueBody(form)).not.toHaveProperty('links');
    expect(withoutLink(form, link).links).toEqual([]);
  });

  it('여러 개 고른 칸은 첫 이름과 나머지 수를 보인다', () => {
    expect(pickedSummary([])).toBeNull();
    expect(pickedSummary(['민석'])).toBe('민석');
    expect(pickedSummary(['민석', '지은', '준호'])).toBe('민석 외 2');
  });
});
