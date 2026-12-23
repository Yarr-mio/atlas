import { describe, expect, it } from 'vitest';
import { parseQaBugKey, QA_BUG_KEY_KIND } from '@/features/qa/lib/bug-key';
import { bugWorkKind, QA_BUG_WORK } from '@/features/qa/lib/bug-work';

const ME = 'user-me';
const OTHER = 'user-other';

describe('버그 상세 작업 표시', () => {
  it('담당 개발자에게만 상태별 버튼을 연다', () => {
    expect(
      bugWorkKind({
        status: 'awaiting_fix',
        userId: ME,
        assigneeId: ME,
        reporterId: OTHER,
      }),
    ).toBe(QA_BUG_WORK.assigneeWait);
    expect(
      bugWorkKind({
        status: 'needs_repro',
        userId: ME,
        assigneeId: ME,
        reporterId: OTHER,
      }),
    ).toBe(QA_BUG_WORK.assigneeRepro);
    expect(
      bugWorkKind({
        status: 'fixing',
        userId: ME,
        assigneeId: ME,
        reporterId: OTHER,
      }),
    ).toBe(QA_BUG_WORK.assigneeFixing);
    expect(
      bugWorkKind({
        status: 'awaiting_fix',
        userId: OTHER,
        assigneeId: ME,
        reporterId: OTHER,
      }),
    ).toBe(QA_BUG_WORK.none);
  });

  it('재검증 대기는 보고한 사람에게만 연다', () => {
    expect(
      bugWorkKind({
        status: 'awaiting_reverify',
        userId: ME,
        assigneeId: OTHER,
        reporterId: ME,
      }),
    ).toBe(QA_BUG_WORK.reverify);
    expect(
      bugWorkKind({
        status: 'awaiting_reverify',
        userId: OTHER,
        assigneeId: OTHER,
        reporterId: ME,
      }),
    ).toBe(QA_BUG_WORK.none);
  });

  it('BUG 번호만 상세 주소로 받는다', () => {
    expect(parseQaBugKey('BUG-12')).toEqual({
      kind: QA_BUG_KEY_KIND.ok,
      seq: 12,
      key: 'BUG-12',
    });
    expect(parseQaBugKey('BUG-0').kind).toBe(QA_BUG_KEY_KIND.invalid);
  });
});
