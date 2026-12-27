import {
  type QaCase,
  type QaCaseActivity,
  type QaCompletion,
} from '@polaris/schema';
import type { ApiCall, ApiReply } from '@/shared/testing/stub-api';

export const MET: QaCompletion = {
  blockers: { met: true, passed: 12, total: 12, remaining: [] },
  bugs: { met: true, open: [] },
  rounds: [
    {
      round: 'first',
      counts: { pass: 12, fail: 0, inProgress: 0, notRun: 0 },
      bugs: [],
    },
  ],
  activities: [],
};

export const UNMET: QaCompletion = {
  ...MET,
  blockers: {
    met: false,
    passed: 11,
    total: 12,
    remaining: [{ key: 'TC-07', state: 'fail' }],
  },
};

const ACTIONS = {
  request: ['awaiting_confirmation', 'completion_requested'],
  confirm: ['done', 'completion_confirmed'],
  return: ['second_test', 'completion_returned'],
} as const;

export interface CompletionState {
  item: QaCase;
  completion: QaCompletion;
  /** 있으면 쓰기를 이 문구로 거절 */
  conflict?: string;
}

function activity(
  type: QaCaseActivity['type'],
  memo: string | null,
): QaCaseActivity {
  return {
    id: crypto.randomUUID(),
    type,
    actor: { userId: crypto.randomUUID(), name: '하늘' },
    memo,
    createdAt: new Date().toISOString(),
  };
}

/** 완료 조건 조회와 요청, 확인, 되돌리기, 서버처럼 상태와 기록을 바꿈 */
export function replyCompletion(
  state: CompletionState,
  call: ApiCall,
): ApiReply | undefined {
  const [, action] = /\/completion(?:\/(\w+))?$/.exec(call.path) ?? [];
  if (!call.path.includes('/completion')) {
    return undefined;
  }
  if (action === undefined) {
    return { body: state.completion };
  }
  if (state.conflict !== undefined) {
    return { status: 409, body: { detail: state.conflict } };
  }
  const memo = (call.body as { memo?: string } | undefined)?.memo ?? '';
  const [status, type] = ACTIONS[action as keyof typeof ACTIONS];
  state.item = { ...state.item, status };
  state.completion = {
    ...state.completion,
    activities: [
      ...state.completion.activities,
      activity(type, memo === '' ? null : memo),
    ],
  };
  return { body: state.item };
}
