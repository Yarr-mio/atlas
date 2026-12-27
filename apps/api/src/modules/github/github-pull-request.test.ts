import { describe, expect, it } from 'vitest';
import {
  GitHubPullRequestData,
  toSnapshot,
} from '@/modules/github/github-pull-request.ts';

const REPOSITORY_ID = 11;
const FORK_ID = 22;
const BASE = {
  number: 42,
  title: '채팅 재연결',
  state: 'open',
  draft: false,
  merged_at: null,
  updated_at: '2026-12-24T01:00:00Z',
  head: { ref: 'feat/ATLAS-21', repo: { id: REPOSITORY_ID } },
  base: { repo: { id: REPOSITORY_ID } },
};

function snapshot(patch: Record<string, unknown>) {
  return toSnapshot(GitHubPullRequestData.parse({ ...BASE, ...patch }));
}

describe('toSnapshot', () => {
  it('열림 · 초안 · 닫힘 · 머지됨을 가린다', () => {
    expect(snapshot({}).state).toBe('open');
    expect(snapshot({ draft: true }).state).toBe('draft');
    expect(snapshot({ state: 'closed', draft: true }).state).toBe('closed');
    expect(
      snapshot({ state: 'closed', merged_at: '2026-12-24T01:00:00Z' }).state,
    ).toBe('merged');
  });

  it('포크에서 온 PR과 포크가 지워진 PR은 브랜치 이름을 버린다', () => {
    expect(snapshot({}).headRef).toBe('feat/ATLAS-21');
    const ref = 'feat/ATLAS-21';
    expect(
      snapshot({ head: { ref, repo: { id: FORK_ID } } }).headRef,
    ).toBeNull();
    expect(snapshot({ head: { ref, repo: null } }).headRef).toBeNull();
  });
});
