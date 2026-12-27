import { IssueStatus } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { callProject, createBranch } from './support/dev-doc-fixture.ts';
import {
  at,
  type GitHubFixture,
  moveIssue,
  pullUrl,
  readRepositories,
  sendPullRequest,
  startGitHubFixture,
} from './support/github-fixture.ts';
import {
  headOf,
  linkPullRequest,
  merged,
  type Scene,
  scene,
  sendBranch,
  statusOf,
} from './support/github-scene.ts';
import {
  addIssueLink,
  callIssues,
  readIssue,
} from './support/issue-fixture.ts';
import { CREATED, OK } from './support/qa-case-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const FORK_ID = 1;

let g: GitHubFixture;

beforeAll(async () => {
  g = await startGitHubFixture();
}, CONTAINER_TIMEOUT_MS);

afterAll(() => g.stop());

const tenant = () => g.testDb.db.tenant(g.f.workspaceId);

const systemUpdates = ({ issue }: Scene) =>
  tenant().statusUpdate.findMany({
    where: { issueId: issue.id, kind: 'system' },
    orderBy: { createdAt: 'asc' },
  });

describe('이슈 자동 전환(I-8)', () => {
  it('브랜치 생성 → 진행 중, PR 열림 → 리뷰, 머지 → 완료이고 기록이 남는다', async () => {
    const s = await scene(g, 'TA');
    const head = headOf(s);
    await sendBranch(g, s, head.ref);
    expect(await statusOf(g, s)).toBe('in_progress');
    await sendPullRequest(g, s.connected, 'opened', {
      number: 42,
      head,
      updated_at: at(1),
    });
    expect(await statusOf(g, s)).toBe('in_review');
    await sendPullRequest(g, s.connected, 'closed', {
      number: 42,
      head,
      ...merged(2),
    });
    expect(await statusOf(g, s)).toBe('done');
    const url = pullUrl(s.connected, 42);
    const common = { actorUserId: null, viaGrantId: null, branch: head.ref };
    expect(await systemUpdates(s)).toMatchObject([
      {
        ...common,
        links: [],
        statusFrom: s.issue.status,
        statusTo: 'in_progress',
      },
      {
        ...common,
        summary: 'PR #42 열림',
        links: [url],
        statusFrom: 'in_progress',
        statusTo: 'in_review',
      },
      {
        ...common,
        summary: 'PR #42 머지됨',
        links: [url],
        statusFrom: 'in_review',
        statusTo: 'done',
      },
    ]);
  });

  it('이슈 키가 없어도 이은 브랜치 폴더 · 이슈에 단 PR 링크로 찾는다', async () => {
    const s = await scene(g, 'TB');
    const branch = await createBranch(g.f, s.key, {
      name: 'feat/no-key',
      repositoryId: s.connected.repository.id,
    });
    await addIssueLink(
      g.f,
      { key: s.key, number: s.issue.number },
      { kind: 'branch', devBranchId: branch.id },
    );
    await sendBranch(g, s, 'feat/no-key');
    expect(await statusOf(g, s)).toBe('in_progress');
    await linkPullRequest(g, s, 1);
    await sendPullRequest(g, s.connected, 'opened', { number: 1 });
    expect(await statusOf(g, s)).toBe('in_review');
  });

  it('태그 생성과 초안 PR은 옮기지 않고, 초안이 리뷰 준비되면 옮긴다', async () => {
    const s = await scene(g, 'TC');
    const head = headOf(s);
    await sendBranch(g, s, head.ref, 'tag');
    await sendPullRequest(g, s.connected, 'opened', {
      number: 1,
      head,
      draft: true,
      updated_at: at(1),
    });
    expect(await statusOf(g, s)).toBe(s.issue.status);
    await sendPullRequest(g, s.connected, 'ready_for_review', {
      number: 1,
      head,
      updated_at: at(2),
    });
    expect(await statusOf(g, s)).toBe('in_review');
  });

  it('이어진 PR이 모두 머지돼야 완료가 된다', async () => {
    const s = await scene(g, 'TD');
    const head = headOf(s);
    await linkPullRequest(g, s, 2);
    await sendPullRequest(g, s.connected, 'opened', { number: 1, head });
    await sendPullRequest(g, s.connected, 'opened', { number: 2 });
    await sendPullRequest(g, s.connected, 'closed', {
      number: 1,
      head,
      ...merged(3),
    });
    expect(await statusOf(g, s)).toBe('in_review');
    await sendPullRequest(g, s.connected, 'closed', {
      number: 2,
      ...merged(4),
    });
    expect(await statusOf(g, s)).toBe('done');
  });

  it('두 PR이 동시에 머지돼도 완료가 된다', async () => {
    const s = await scene(g, 'TE');
    const head = headOf(s);
    for (const number of [1, 2]) {
      await sendPullRequest(g, s.connected, 'opened', { number, head });
    }
    await Promise.all(
      [1, 2].map((number) =>
        sendPullRequest(g, s.connected, 'closed', {
          number,
          head,
          ...merged(5),
        }),
      ),
    );
    expect(await statusOf(g, s)).toBe('done');
    expect(
      (await systemUpdates(s)).filter(
        ({ statusTo }) => statusTo === IssueStatus.enum.done,
      ),
    ).toHaveLength(1);
  });

  it('머지 없이 닫힌 PR은 상태를 바꾸지 않는다', async () => {
    const s = await scene(g, 'TF');
    const head = headOf(s);
    await sendPullRequest(g, s.connected, 'opened', { number: 1, head });
    await sendPullRequest(g, s.connected, 'closed', {
      number: 1,
      head,
      state: 'closed',
      updated_at: at(2),
    });
    expect(await statusOf(g, s)).toBe('in_review');
  });

  it('완료 · 취소된 이슈는 건드리지 않는다', async () => {
    const s = await scene(g, 'TG');
    for (const status of ['done', 'canceled'] as const) {
      await moveIssue(g, s.issue.id, status);
      await sendBranch(g, s, headOf(s).ref);
      await sendPullRequest(g, s.connected, 'reopened', {
        number: 1,
        head: headOf(s),
      });
      expect(await statusOf(g, s)).toBe(status);
    }
    expect(await systemUpdates(s)).toEqual([]);
  });

  it('같은 배달이 두 번 와도 한 번만 반영한다', async () => {
    const s = await scene(g, 'TH');
    const deliveryId = randomUUID();
    const patch = { number: 1, head: headOf(s) };
    await sendPullRequest(g, s.connected, 'opened', { ...patch, deliveryId });
    await moveIssue(g, s.issue.id, 'in_progress');
    await sendPullRequest(g, s.connected, 'opened', { ...patch, deliveryId });
    expect(await statusOf(g, s)).toBe('in_progress');
    expect(await systemUpdates(s)).toHaveLength(1);
  });

  it('머지보다 늦게 온 opened는 완료된 이슈도, 되돌린 이슈도 밀지 않는다', async () => {
    const s = await scene(g, 'TI');
    const head = headOf(s);
    await sendPullRequest(g, s.connected, 'closed', {
      number: 1,
      head,
      ...merged(5),
    });
    expect(await statusOf(g, s)).toBe('done');
    await moveIssue(g, s.issue.id, 'todo');
    await sendPullRequest(g, s.connected, 'opened', {
      number: 1,
      head,
      updated_at: at(1),
    });
    expect(await statusOf(g, s)).toBe('todo');
  });

  it('포크에서 연 PR은 브랜치 이름에 이슈 키가 있어도 잇지 않는다', async () => {
    const s = await scene(g, 'TJ');
    await sendPullRequest(g, s.connected, 'opened', {
      number: 1,
      head: { ref: headOf(s).ref, repo: { id: FORK_ID } },
    });
    expect(await statusOf(g, s)).toBe(s.issue.status);
  });

  it('점유 · 담당 · 막힘은 바꾸지 않는다', async () => {
    const s = await scene(g, 'TK');
    const { member } = g.f;
    const path = `/${s.issue.number}/updates`;
    for (const body of [
      { kind: 'start', summary: '시작' },
      { kind: 'blocked', summary: '키를 기다림' },
    ]) {
      const response = await callIssues(g.f, s.key, path, {
        method: 'POST',
        body,
      });
      expect(response.status).toBe(CREATED);
    }
    const before = await readIssue(g.f, s.key, s.issue.number);
    await sendPullRequest(g, s.connected, 'opened', {
      number: 1,
      head: headOf(s),
    });
    const after = await readIssue(g.f, s.key, s.issue.number);
    expect(after.status).toBe('in_review');
    expect(after).toMatchObject({
      claim: before.claim,
      assignees: before.assignees,
      blocked: true,
      version: before.version,
    });
    expect(after.claim).toMatchObject({ user: { userId: member.id } });
  });

  it('프로젝트에서 끄면 PR 상태만 바뀌고 이슈는 그대로다', async () => {
    const s = await scene(g, 'TL');
    await linkPullRequest(g, s, 1);
    const patch = (body: Record<string, unknown>) =>
      callProject(g.f, s.key, g.f.owner.cookie, { method: 'PATCH', body });
    expect((await patch({ issueAutoTransition: false })).status).toBe(OK);
    const { githubApp } = await readRepositories(g, s.key);
    expect(githubApp?.issueAutoTransition).toBe(false);
    await sendPullRequest(g, s.connected, 'opened', { number: 1 });
    expect(await statusOf(g, s)).toBe(s.issue.status);
    expect(await tenant().gitHubPullRequest.count()).toBeGreaterThan(0);
    await patch({ agentPlanningWritePolicy: 'propose_all' });
    expect(
      (await readRepositories(g, s.key)).githubApp?.issueAutoTransition,
    ).toBe(false);
  });
});
