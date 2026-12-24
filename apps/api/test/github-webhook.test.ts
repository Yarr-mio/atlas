import { SseEntity } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addRepository,
  callProject,
  freshProject,
} from './support/dev-doc-fixture.ts';
import { waitFor } from './support/collab-client.ts';
import {
  at,
  connectedRepository,
  docPullRequest,
  docWithPullRequest,
  eventSource,
  type GitHubFixture,
  pullRequest,
  pullUrl,
  readRepositories,
  sendPullRequest,
  sendWebhook,
  startGitHubFixture,
  uniqueId,
  uniqueRepository,
} from './support/github-fixture.ts';
import {
  addIssueLink,
  createIssue,
  issueLinks,
} from './support/issue-fixture.ts';
import { NO_CONTENT } from './support/qa-case-fixture.ts';
import { SseReader } from './support/sse-reader.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const UNAUTHORIZED = 401;
const PAYLOAD_TOO_LARGE = 413;
/** 다른 API 상한(2 MB)보다 크고 웹훅 상한(5 MB)보다 작은 글 */
const BIG_TEXT = 'a'.repeat(3 * 1024 * 1024);
const TOO_BIG_TEXT = 'a'.repeat(6 * 1024 * 1024);

let g: GitHubFixture;

beforeAll(async () => {
  g = await startGitHubFixture();
}, CONTAINER_TIMEOUT_MS);

afterAll(() => g.stop());

const tenant = () => g.testDb.db.tenant(g.f.workspaceId);

async function setup(prefix: string) {
  const key = await freshProject(g.f, prefix);
  return { key, connected: await connectedRepository(g, key) };
}

async function sourceOf(key: string): Promise<string | undefined> {
  return (await readRepositories(g, key)).items[0]?.source;
}

describe('웹훅 받기', () => {
  it('서명이 없거나 틀리면 401이고 아무것도 바꾸지 않는다', async () => {
    const { key, connected } = await setup('WA');
    const payload = {
      action: 'opened',
      ...eventSource(connected),
      pull_request: pullRequest(connected, { number: 1 }),
    };
    for (const signature of [null, 'sha256=00', `sha256=${'0'.repeat(64)}`]) {
      const response = await sendWebhook(g, 'pull_request', payload, {
        signature,
      });
      expect(response.status).toBe(UNAUTHORIZED);
    }
    const url = pullUrl(connected, 1);
    expect(await tenant().gitHubPullRequest.count({ where: { url } })).toBe(0);
    expect(await sourceOf(key)).toBe('github_app');
  });

  it('ping과 다루지 않는 이벤트는 받기만 한다', async () => {
    expect((await sendWebhook(g, 'ping', { zen: 'x' })).status).toBe(
      NO_CONTENT,
    );
    expect((await sendWebhook(g, 'push', {})).status).toBe(NO_CONTENT);
  });

  it('서명은 맞지만 모양이 다른 내용은 400이다', async () => {
    const response = await sendWebhook(g, 'pull_request', { action: 'opened' });
    expect(response.status).toBe(400);
  });

  it('웹훅만 본문 상한이 따로고, 다른 API의 상한은 그대로다', async () => {
    const big = await sendWebhook(g, 'push', { text: BIG_TEXT });
    expect(big.status).toBe(NO_CONTENT);
    const tooBig = await sendWebhook(g, 'push', { text: TOO_BIG_TEXT });
    expect(tooBig.status).toBe(PAYLOAD_TOO_LARGE);
    const other = await callProject(
      g.f,
      'ATLAS/repositories',
      g.f.member.cookie,
      { method: 'POST', body: { fullName: BIG_TEXT, alias: 'BE' } },
    );
    expect(other.status).toBe(PAYLOAD_TOO_LARGE);
  });
});

describe('PR 상태', () => {
  it('열림 → 초안 → 닫힘 → 머지를 문서와 이슈가 같은 값으로 보인다', async () => {
    const { key, connected } = await setup('WB');
    const url = pullUrl(connected, 2);
    const { docId } = await docWithPullRequest(g, key, url);
    const issue = await createIssue(g.f, key, { title: '채팅' });
    await addIssueLink(
      g.f,
      { key, number: issue.number },
      { kind: 'github', url },
    );
    const steps = [
      ['opened', { state: 'open' }, 'open'],
      ['converted_to_draft', { state: 'open', draft: true }, 'draft'],
      ['closed', { state: 'closed' }, 'closed'],
      ['closed', { state: 'closed', merged_at: at(9) }, 'merged'],
    ] as const;
    for (const [index, [action, patch, state]] of steps.entries()) {
      await sendPullRequest(g, connected, action, {
        number: 2,
        title: `제목 ${index}`,
        updated_at: at(index),
        ...patch,
      });
      const expected = { state, title: `제목 ${index}` };
      expect(await docPullRequest(g, key, docId)).toEqual(expected);
      expect(await issueLinks(g.f, key, issue.number)).toMatchObject([
        { kind: 'github_pr', url, pullRequest: expected },
      ]);
    }
  });

  it('순서가 뒤바뀌어 늦게 온 옛 이벤트는 새 상태를 덮지 않는다', async () => {
    const { key, connected } = await setup('WC');
    const { docId } = await docWithPullRequest(g, key, pullUrl(connected, 3));
    await sendPullRequest(g, connected, 'closed', {
      number: 3,
      title: '새 제목',
      state: 'closed',
      merged_at: at(5),
      updated_at: at(5),
    });
    await sendPullRequest(g, connected, 'opened', {
      number: 3,
      title: '옛 제목',
      updated_at: at(1),
    });
    expect(await docPullRequest(g, key, docId)).toEqual({
      state: 'merged',
      title: '새 제목',
    });
  });

  it('PR을 붙일 때 GitHub를 기다리지 않고, 이미 있는 PR의 상태는 뒤에서 채운다', async () => {
    const { key, connected } = await setup('WD');
    g.github.putPullRequest(
      connected.github.fullName,
      pullRequest(connected, {
        number: 4,
        title: '이미 머지한 PR',
        state: 'closed',
        merged_at: at(0),
      }),
    );
    const url = pullUrl(connected, 4);
    let answer = () => {};
    g.github.pullRequestGate = new Promise((resolve) => {
      answer = resolve;
    });
    const { docId, link } = await docWithPullRequest(g, key, url);
    expect(link.pullRequest).toBeNull();
    answer();
    expect(await waitFor(() => docPullRequest(g, key, docId))).toEqual({
      state: 'merged',
      title: '이미 머지한 PR',
    });
  });

  it('GitHub에서 읽지 못해도 PR은 붙고 상태만 빈다', async () => {
    const { key, connected } = await setup('WE');
    const { link } = await docWithPullRequest(g, key, pullUrl(connected, 404));
    expect(link.pullRequest).toBeNull();
  });

  it('상태가 바뀌면 그 문서와 이슈의 SSE가 나간다', async () => {
    const { key, connected } = await setup('WF');
    const url = pullUrl(connected, 6);
    const { docId } = await docWithPullRequest(g, key, url);
    const issue = await createIssue(g.f, key, { title: '알림' });
    await addIssueLink(
      g.f,
      { key, number: issue.number },
      { kind: 'github', url },
    );
    const reader = new SseReader(
      await fetch(`${g.auth.baseUrl}/workspaces/${g.f.ws}/events`, {
        headers: { cookie: g.f.member.cookie },
      }),
    );
    try {
      await sendPullRequest(g, connected, 'opened', { number: 6 });
      await reader.until(
        ({ entity, id }) => entity === SseEntity.enum.dev_doc && id === docId,
      );
      await reader.until(
        ({ entity, id }) => entity === SseEntity.enum.issue && id === issue.id,
      );
    } finally {
      await reader.cancel();
    }
  });
});

describe('범위', () => {
  it('수동 등록 레포는 같은 이름의 웹훅이 와도 바뀌지 않는다', async () => {
    const key = await freshProject(g.f, 'WG');
    const github = uniqueRepository();
    await addRepository(g.f, key, { fullName: github.fullName, alias: 'BE' });
    const url = pullUrl({ github }, 7);
    const { docId } = await docWithPullRequest(g, key, url);
    const response = await sendWebhook(g, 'pull_request', {
      action: 'opened',
      ...eventSource({ github, installationId: uniqueId() }),
      pull_request: pullRequest({ github }, { number: 7 }),
    });
    expect(response.status).toBe(NO_CONTENT);
    expect(await docPullRequest(g, key, docId)).toBeNull();
    expect(await sourceOf(key)).toBe('manual');
  });

  it('같은 팀에서 이은 레포라도 수동 등록한 프로젝트에는 상태가 보이지 않는다', async () => {
    const { connected } = await setup('WH');
    const manual = await freshProject(g.f, 'WI');
    await addRepository(g.f, manual, {
      fullName: connected.github.fullName,
      alias: 'BE',
    });
    const { docId } = await docWithPullRequest(
      g,
      manual,
      pullUrl(connected, 8),
    );
    await sendPullRequest(g, connected, 'opened', { number: 8 });
    expect(await docPullRequest(g, manual, docId)).toBeNull();
  });

  it('다른 팀의 PR 상태 · 이슈는 바뀌지 않는다', async () => {
    const { connected } = await setup('WJ');
    const other = {
      team: g.f.otherWs,
      cookie: g.f.otherTeamMember.cookie,
    };
    await callProject(g.f, 'ATLAS/repositories', other.cookie, {
      team: other.team,
      method: 'POST',
      body: { fullName: connected.github.fullName, alias: 'BE' },
    });
    const created = await callProject(g.f, 'ATLAS/issues', other.cookie, {
      team: other.team,
      method: 'POST',
      body: { title: '다른 팀 이슈' },
    });
    const { id, workspaceId, status } =
      await g.testDb.prisma.issue.findUniqueOrThrow({
        where: { id: ((await created.json()) as { id: string }).id },
      });
    await sendPullRequest(g, connected, 'opened', {
      number: 9,
      head: { ref: 'feat/ATLAS-1', repo: { id: connected.github.id } },
    });
    const otherTenant = g.testDb.db.tenant(workspaceId);
    const after = await otherTenant.issue.findUniqueOrThrow({ where: { id } });
    expect(after.status).toBe(status);
    expect(await otherTenant.gitHubPullRequest.count()).toBe(0);
    expect(await otherTenant.gitHubDelivery.count()).toBe(0);
  });
});

it('같은 배달이 동시에 두 번 와도 기록은 하나다', async () => {
  const { connected } = await setup('WO');
  const deliveryId = randomUUID();
  await Promise.all(
    [1, 2].map(() =>
      sendPullRequest(g, connected, 'opened', { number: 11, deliveryId }),
    ),
  );
  expect(await tenant().gitHubDelivery.count({ where: { deliveryId } })).toBe(
    1,
  );
});
