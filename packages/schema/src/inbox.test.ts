import { describe, expect, it } from 'vitest';
import { INBOX_RESOLVES_ON_OPEN, InboxKind, InboxListQuery } from './inbox.ts';

describe('해결 시점 (알림 노트 2절)', () => {
  it('승인 · 승인 취소는 눌러 대상으로 이동할 때 해결된다', () => {
    expect(INBOX_RESOLVES_ON_OPEN[InboxKind.enum.version_approved]).toBe(true);
    expect(
      INBOX_RESOLVES_ON_OPEN[InboxKind.enum.version_approval_revoked],
    ).toBe(true);
  });

  it('기획 변경은 열어도 남고(확인함으로 해결), 일정 영향은 열면 해결된다', () => {
    expect(INBOX_RESOLVES_ON_OPEN[InboxKind.enum.plan_change]).toBe(false);
    expect(INBOX_RESOLVES_ON_OPEN[InboxKind.enum.schedule_impact]).toBe(true);
  });

  it('모든 종류에 해결 시점이 정해져 있다', () => {
    expect(Object.keys(INBOX_RESOLVES_ON_OPEN).sort()).toEqual(
      [...InboxKind.options].sort(),
    );
  });
});

describe('InboxListQuery', () => {
  it('탭이 없으면 미해결이다', () => {
    expect(InboxListQuery.parse({}).tab).toBe('open');
  });

  it('모르는 탭은 막는다', () => {
    expect(InboxListQuery.safeParse({ tab: 'all' }).success).toBe(false);
  });
});
