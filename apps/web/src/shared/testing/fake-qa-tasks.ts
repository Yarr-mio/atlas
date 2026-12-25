import type { QaBugTask, QaCaseTask, QaTestTask } from '@polaris/schema';

export const TASK_SHEET_ID = '0193f6b0-0000-7000-8000-0000000000c1';
export const TASK_ROW_ID = '0193f6b0-0000-7000-8000-0000000000c2';

const BASE = {
  qaCaseKey: 'QA-3',
  requestedBy: {
    userId: '0193f6b0-0000-7000-8000-000000000002',
    name: '지은',
  },
  updatedAt: '2026-12-10T00:00:00.000Z',
};

export function caseTask(extra: Partial<QaCaseTask> = {}): QaCaseTask {
  return {
    ...BASE,
    kind: 'case',
    id: '0193f6b0-0000-7000-8000-0000000000a1',
    key: 'QA-3',
    title: '저장 목록 개편',
    status: 'first_test',
    dueOn: null,
    tcDone: 8,
    tcTotal: 14,
    ...extra,
  };
}

export function testTask(extra: Partial<QaTestTask> = {}): QaTestTask {
  return {
    ...BASE,
    kind: 'test',
    id: TASK_ROW_ID,
    key: 'TC-02',
    title: '뒤로가기 후 동의 유지',
    sheetId: TASK_SHEET_ID,
    result: null,
    ...extra,
  };
}

export function bugTask(extra: Partial<QaBugTask> = {}): QaBugTask {
  return {
    ...BASE,
    kind: 'fix',
    id: '0193f6b0-0000-7000-8000-0000000000b1',
    key: 'BUG-12',
    title: '동의 풀림',
    bugKind: 'bug',
    status: 'awaiting_fix',
    reopened: false,
    urgent: false,
    fixRound: 0,
    deploy: null,
    ...extra,
  };
}
