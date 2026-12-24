import { describe, expect, it } from 'vitest';
import {
  allMerged,
  canAdvance,
} from '@/modules/issue/issue-auto-transition-rules.ts';

describe('canAdvance', () => {
  it('앞으로만 옮긴다', () => {
    expect(canAdvance('backlog', 'in_progress')).toBe(true);
    expect(canAdvance('todo', 'in_review')).toBe(true);
    expect(canAdvance('in_review', 'done')).toBe(true);
    expect(canAdvance('in_review', 'in_progress')).toBe(false);
    expect(canAdvance('in_progress', 'in_progress')).toBe(false);
  });

  it('완료 · 취소된 이슈는 건드리지 않는다', () => {
    expect(canAdvance('done', 'in_review')).toBe(false);
    expect(canAdvance('canceled', 'in_progress')).toBe(false);
    expect(canAdvance('canceled', 'done')).toBe(false);
  });
});

describe('allMerged', () => {
  it('이어진 PR이 모두 머지돼야 한다', () => {
    expect(allMerged(['merged'])).toBe(true);
    expect(allMerged(['merged', 'merged'])).toBe(true);
    expect(allMerged(['merged', 'open'])).toBe(false);
    expect(allMerged(['merged', 'draft'])).toBe(false);
  });

  it('머지 없이 닫힌 PR이나 상태를 모르는 PR이 있으면 아니다', () => {
    expect(allMerged(['merged', 'closed'])).toBe(false);
    expect(allMerged(['merged', null])).toBe(false);
    expect(allMerged([])).toBe(false);
  });
});
