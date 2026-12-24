import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  at,
  type GitHubFixture,
  pullRequest,
  sendPullRequest,
  startGitHubFixture,
} from './support/github-fixture.ts';
import { headOf, merged, scene, statusOf } from './support/github-scene.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

/** GitHub 목록 한 쪽 */
const PAGE_SIZE = 100;

let g: GitHubFixture;

beforeAll(async () => {
  g = await startGitHubFixture();
}, CONTAINER_TIMEOUT_MS);

afterAll(() => g.stop());

describe('App을 잇기 전에 열린 PR(I-8)', () => {
  it('브랜치 이름으로만 이어진 것도 완료를 막는다', async () => {
    const early = PAGE_SIZE + 1;
    const s = await scene(g, 'OA', (unconnected) => [
      ...Array.from({ length: PAGE_SIZE }, (_, index) =>
        pullRequest(unconnected.connected, { number: index + 1 }),
      ),
      pullRequest(unconnected.connected, {
        number: early,
        head: headOf(unconnected),
      }),
    ]);
    const merge = (number: number, minute: number) =>
      sendPullRequest(g, s.connected, 'closed', {
        number,
        head: headOf(s),
        ...merged(minute),
      });
    await sendPullRequest(g, s.connected, 'opened', {
      number: early + 1,
      head: headOf(s),
      updated_at: at(1),
    });
    await merge(early + 1, 2);
    expect(await statusOf(g, s)).toBe('in_review');
    await merge(early, 3);
    expect(await statusOf(g, s)).toBe('done');
  });

  it('목록을 읽지 못한 동안은 완료로 옮기지 않고, 읽히면 다시 옮긴다', async () => {
    g.github.pullRequestListDown = true;
    try {
      const s = await scene(g, 'OB');
      const head = headOf(s);
      const openAndMerge = async (number: number, minute: number) => {
        const opened = { number, head, updated_at: at(minute) };
        await sendPullRequest(g, s.connected, 'opened', opened);
        await sendPullRequest(g, s.connected, 'closed', {
          ...opened,
          ...merged(minute + 1),
        });
      };
      await openAndMerge(1, 1);
      expect(await statusOf(g, s)).toBe('in_review');
      g.github.pullRequestListDown = false;
      await openAndMerge(2, 3);
      expect(await statusOf(g, s)).toBe('done');
    } finally {
      g.github.pullRequestListDown = false;
    }
  });
});
