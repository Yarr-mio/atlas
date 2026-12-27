import type { QaTask } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  filterQaTasks,
  type QaMineFilter,
  type QaMineGroup,
  qaTaskFilterIn,
  qaTaskKindsOf,
  qaTaskProgress,
  qaTaskRecent,
  qaTaskStatus,
} from '@/features/qa/lib/mine';
import { bugTask, caseTask, testTask } from '@/shared/testing/fake-qa-tasks';

const REVERIFY = bugTask({
  kind: 'reverify',
  status: 'awaiting_reverify',
  fixRound: 1,
  deploy: 'STG 1.4.1',
});
const ASSIGN = bugTask({ kind: 'assign' });
const ALL: QaTask[] = [bugTask(), REVERIFY, ASSIGN, caseTask(), testTask()];

describe('내 할 일 필터', () => {
  const kinds = (...input: [QaMineGroup, QaMineFilter]) =>
    filterQaTasks(ALL, ...input).map((item) => item.kind);

  it('전체는 순서대로 모두, 종류를 고르면 그 종류만 남긴다', () => {
    expect(filterQaTasks(ALL, 'all', 'all')).toEqual(ALL);
    for (const kind of ['case', 'test', 'reverify', 'fix', 'assign'] as const) {
      expect(kinds('all', kind)).toEqual([kind]);
    }
  });

  it('분류로 묶고 할 일로 더 좁힌다', () => {
    expect(kinds('case', 'all')).toEqual(['case']);
    expect(kinds('tc', 'all')).toEqual(['test']);
    expect(kinds('report', 'all')).toEqual(['fix', 'reverify', 'assign']);
    expect(kinds('report', 'reverify')).toEqual(['reverify']);
  });

  it('분류를 바꾸면 그 안에 있는 할 일만 유지한다', () => {
    expect(qaTaskKindsOf('report')).toEqual(['reverify', 'fix', 'assign']);
    expect(qaTaskFilterIn('report', 'fix')).toBe('fix');
    expect(qaTaskFilterIn('tc', 'fix')).toBe('all');
    expect(qaTaskFilterIn('all', 'fix')).toBe('fix');
  });
});

describe('내 할 일 표기', () => {
  it('진행은 실행한 TC 수와 해결 회차를 보인다', () => {
    expect(qaTaskProgress(caseTask())).toBe('TC 8 / 14 실행');
    expect(qaTaskProgress(caseTask({ tcDone: 0, tcTotal: 0 }))).toBe('—');
    expect(qaTaskProgress(testTask())).toBe('—');
    expect(qaTaskProgress(bugTask())).toBe('—');
    expect(qaTaskProgress(REVERIFY)).toBe('1차 해결 · STG 1.4.1');
  });

  it('상태는 미실행과 진행 중을 나누고 마감이 있으면 최근 대신 보인다', () => {
    expect(qaTaskStatus(testTask()).label).toBe('미실행');
    expect(qaTaskStatus(testTask({ result: 'in_progress' })).label).toBe(
      '진행 중',
    );
    expect(qaTaskStatus(REVERIFY).label).toBe('재검증 대기');
    expect(qaTaskRecent(caseTask({ dueOn: '2026-12-12' }))).toBe('마감 12/12');
  });
});
