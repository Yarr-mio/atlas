import { describe, expect, it } from 'vitest';
import { parseQaBugKey, QA_BUG_KEY_KIND } from '@/features/qa/lib/bug-key';
import {
  bugAssignable,
  bugDraftEditable,
  bugHoldKind,
  bugReassignable,
  bugBodyEditable,
  bugSupplementable,
  bugWorkKind,
  QA_BUG_HOLD,
  QA_BUG_WORK,
} from '@/features/qa/lib/bug-work';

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

  it('2차 테스트는 요청 대상과 다른 팀원에게 열고 담당 개발자는 요청 대상일 때만 연다', () => {
    const waiting = { status: 'awaiting_reverify', reporterId: OTHER } as const;
    const dev = { ...waiting, userId: ME, assigneeId: ME };
    expect(bugWorkKind({ ...waiting, userId: 'user-pm', assigneeId: ME })).toBe(
      QA_BUG_WORK.reverify,
    );
    expect(bugWorkKind(dev)).toBe(QA_BUG_WORK.none);
    expect(bugWorkKind({ ...dev, verifierId: ME })).toBe(QA_BUG_WORK.reverify);
  });

  it('초안은 쓴 사람만 이어서 작성하고 장애 종류는 제외한다', () => {
    const mine = {
      kind: 'bug',
      status: 'drafting',
      userId: ME,
      reporterId: ME,
    } as const;
    expect(bugDraftEditable(mine)).toBe(true);
    expect(bugDraftEditable({ ...mine, kind: 'improvement' })).toBe(true);
    expect(bugDraftEditable({ ...mine, kind: 'incident' })).toBe(false);
    expect(bugDraftEditable({ ...mine, status: 'awaiting_fix' })).toBe(false);
    expect(bugDraftEditable({ ...mine, userId: OTHER })).toBe(false);
    expect(bugDraftEditable({ ...mine, userId: undefined })).toBe(false);
  });

  it('보완은 재현 필요일 때 보고한 사람에게만 연다', () => {
    const mine = { userId: ME, reporterId: ME };
    expect(bugSupplementable({ ...mine, status: 'needs_repro' })).toBe(true);
    expect(bugSupplementable({ ...mine, status: 'awaiting_fix' })).toBe(false);
    expect(
      bugSupplementable({
        userId: OTHER,
        reporterId: ME,
        status: 'needs_repro',
      }),
    ).toBe(false);
  });

  it('제목 옆 본문 고치기는 진행 중인 리포트의 보고한 사람에게만 연다', () => {
    const mine = { kind: 'bug', userId: ME, reporterId: ME } as const;
    for (const status of [
      'awaiting_fix',
      'fixing',
      'awaiting_reverify',
    ] as const) {
      expect(bugBodyEditable({ ...mine, status })).toBe(true);
      expect(bugBodyEditable({ ...mine, status, userId: OTHER })).toBe(false);
      expect(bugBodyEditable({ ...mine, status, kind: 'incident' })).toBe(
        false,
      );
    }
    for (const status of [
      'drafting',
      'needs_repro',
      'done',
      'on_hold',
    ] as const) {
      expect(bugBodyEditable({ ...mine, status })).toBe(false);
    }
  });

  it('보류와 다시 열기는 지정한 사람에게만 연다', () => {
    const mine = { userId: ME, assignerId: ME };
    expect(bugHoldKind({ ...mine, status: 'needs_repro' })).toBe(
      QA_BUG_HOLD.hold,
    );
    expect(bugHoldKind({ ...mine, status: 'on_hold' })).toBe(
      QA_BUG_HOLD.reopen,
    );
    expect(bugHoldKind({ ...mine, status: 'drafting' })).toBe(QA_BUG_HOLD.none);
    expect(
      bugHoldKind({ status: 'fixing', userId: OTHER, assignerId: ME }),
    ).toBe(QA_BUG_HOLD.none);
    expect(
      bugHoldKind({ status: 'on_hold', userId: OTHER, assignerId: ME }),
    ).toBe(QA_BUG_HOLD.none);
  });

  it('지정 전이면 팀원 누구나 보류하고 다시 연다', () => {
    const unassigned = { userId: OTHER, assignerId: null };
    expect(bugHoldKind({ ...unassigned, status: 'awaiting_fix' })).toBe(
      QA_BUG_HOLD.hold,
    );
    expect(bugHoldKind({ ...unassigned, status: 'on_hold' })).toBe(
      QA_BUG_HOLD.reopen,
    );
  });

  it('작성 중, 완료, 보류에서는 담당을 고르지 않는다', () => {
    expect(bugAssignable('needs_repro')).toBe(true);
    expect(bugAssignable('drafting')).toBe(false);
    expect(bugAssignable('done')).toBe(false);
    expect(bugAssignable('on_hold')).toBe(false);
  });

  it('담당 바꾸기는 담당이 있고 진행 중일 때 연다', () => {
    const assigned = { assigneeId: OTHER };
    for (const status of [
      'awaiting_fix',
      'needs_repro',
      'fixing',
      'awaiting_reverify',
    ] as const) {
      expect(bugReassignable({ ...assigned, status })).toBe(true);
    }
    for (const status of ['drafting', 'done', 'on_hold'] as const) {
      expect(bugReassignable({ ...assigned, status })).toBe(false);
    }
    expect(bugReassignable({ status: 'fixing', assigneeId: null })).toBe(false);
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
