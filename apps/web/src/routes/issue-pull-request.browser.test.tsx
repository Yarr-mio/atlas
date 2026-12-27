import type { IssueLink, IssueStatusUpdateEntry } from '@polaris/schema';
import { IssueTimelineEntryType } from '@polaris/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ISSUE_PATH,
  type IssueDetailServer,
  stubIssueDetail,
} from '@/routes/testing/issue-detail-fakes';
import { renderAt } from '@/routes/testing/render-route';
import { captureEvents } from '@/shared/testing/capture-events';
import { useViewport } from '@/shared/testing/viewport';

const PULL_URL = 'https://github.com/org/atlas-api/pull/42';
const PULL_NAME = 'org/atlas-api#42 채팅 재연결';
const AT = '2026-12-24T01:00:00.000Z';

type PullLink = Extract<IssueLink, { kind: 'github_pr' | 'github_issue' }>;

function pullLink(state: 'open' | 'merged'): PullLink {
  return {
    kind: 'github_pr',
    id: '0193a000-0000-7000-8000-000000000301',
    deleted: false,
    url: PULL_URL,
    title: 'org/atlas-api#42',
    number: 42,
    pullRequest: { state, title: '채팅 재연결' },
  };
}

/** 서버가 GitHub 이벤트로 남긴 진행 기록 */
function systemUpdate(
  patch: Pick<IssueStatusUpdateEntry, 'summary' | 'statusFrom' | 'statusTo'>,
): IssueStatusUpdateEntry {
  return {
    type: IssueTimelineEntryType.StatusUpdate,
    id: crypto.randomUUID(),
    kind: 'system',
    next: null,
    blockers: null,
    branch: 'feat/atlas-1-chat',
    commitSha: null,
    links: [{ kind: 'text', text: PULL_URL }],
    actor: null,
    viaGrantId: null,
    createdAt: AT,
    ...patch,
  };
}

/** 웹훅이 이슈를 옮긴 뒤의 서버 */
function merge(server: IssueDetailServer): string {
  const issue = server.store.issues[0]!;
  issue.status = 'done';
  server.store.detail.links = [pullLink('merged')];
  server.store.detail.timeline.push(
    systemUpdate({
      summary: 'PR #42 머지됨',
      statusFrom: 'in_review',
      statusTo: 'done',
    }),
  );
  return issue.id;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('E06 이슈의 PR 상태', () => {
  useViewport({ width: 1280, height: 900 });

  it('머리 줄에 PR 상태가, 진행 기록에 자동 전환이 보이고, 머지되면 새로 고침 없이 바뀐다', async () => {
    const events = captureEvents();
    const server = stubIssueDetail();
    server.store.issues[0]!.status = 'in_review';
    server.store.detail.links = [pullLink('open')];
    server.store.detail.timeline = [
      systemUpdate({
        summary: 'PR #42 열림',
        statusFrom: 'in_progress',
        statusTo: 'in_review',
      }),
    ];
    const { screen } = await renderAt(ISSUE_PATH);
    const pulls = screen.getByRole('list', { name: '브랜치 · PR' });
    await expect
      .element(pulls.getByRole('link', { name: PULL_NAME }))
      .toHaveAttribute('href', PULL_URL);
    await expect.element(pulls.getByText('열림')).toBeVisible();
    await expect
      .element(
        screen.getByText(
          'PR #42 열림 → 상태 in_progress에서 in_review로 자동 전환',
        ),
      )
      .toBeVisible();
    await expect
      .element(screen.getByRole('link', { name: 'PR #42 열림' }))
      .toHaveAttribute('href', PULL_URL);

    events.changed('issue', merge(server));
    await expect.element(pulls.getByText('머지됨')).toBeVisible();
    await expect
      .element(
        screen.getByText(
          'PR #42 머지됨 → 상태 in_review에서 done으로 자동 전환',
        ),
      )
      .toBeVisible();
  });
});
