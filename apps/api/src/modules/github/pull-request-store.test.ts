import type { PullRequestState } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { supersedes } from '@/modules/github/pull-request-store.ts';

const EARLIER = '2026-12-24T01:00:00Z';
const LATER = '2026-12-24T01:00:01Z';

function overwrites(
  stored: [PullRequestState, string],
  next: [PullRequestState, string],
): boolean {
  return supersedes(
    { state: stored[0], githubUpdatedAt: new Date(stored[1]) },
    { state: next[0], updatedAt: new Date(next[1]) },
  );
}

describe('supersedes', () => {
  it('더 나중 시점만 덮는다', () => {
    expect(overwrites(['draft', EARLIER], ['open', LATER])).toBe(true);
    expect(overwrites(['closed', LATER], ['open', EARLIER])).toBe(false);
    expect(overwrites(['closed', EARLIER], ['open', LATER])).toBe(true);
  });

  it('머지된 PR은 시각과 상관없이 다른 상태로 바뀌지 않는다', () => {
    expect(overwrites(['merged', EARLIER], ['open', LATER])).toBe(false);
    expect(overwrites(['merged', EARLIER], ['merged', LATER])).toBe(true);
  });

  it('같은 초에 열고 닫으면 닫힌 쪽이 남는다', () => {
    expect(overwrites(['open', EARLIER], ['closed', EARLIER])).toBe(true);
    expect(overwrites(['closed', EARLIER], ['open', EARLIER])).toBe(false);
  });
});
