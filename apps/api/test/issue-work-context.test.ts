import {
  ErrorCode,
  type IssueDetail,
  type IssueLink,
  type IssueLinkList,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadWorkContextIssues } from '@/modules/issue/issue-work-context-issues.ts';
import {
  createMember,
  createTeam,
  restRequest,
} from './support/mcp-fixture.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';
import {
  createBranch,
  createDoc,
  createIssueRow,
  createRepository,
  createRequirement,
  fillIssue,
  type IssueRow,
  linkBranch,
  linkRequirementToDoc,
  linkTargets,
} from './support/work-context-fixture.ts';
import {
  ATLAS,
  callWorkContext,
  linkedIssue,
  readToken,
  REPOSITORY,
  startWorkContextScene,
  WEB,
  type WorkContextScene,
} from './support/work-context-scene.ts';

const OK = 200;
const PARENT_NUMBER = 900;

let scene: WorkContextScene;

const workContext = (args: Record<string, unknown>, token = scene.token) =>
  callWorkContext({ auth: scene.auth, token }, args);

/** 거절된 호출의 오류 코드 */
async function errorCode(
  args: Record<string, unknown>,
  token = scene.token,
): Promise<string> {
  const result = await callWorkContext<{ code: string }>(
    { auth: scene.auth, token },
    args,
  );
  expect(result.isError).toBe(true);
  return result.body.code;
}

/** 웹의 이슈 상세 · 연결 응답 */
async function webIssue(key: string, number: number) {
  const { auth, team, member } = scene;
  const path = `/workspaces/${team.slug}/projects/${key}/issues/${number}`;
  const [issue, links] = await Promise.all([
    restRequest(auth, path, member.cookie),
    restRequest(auth, `${path}/links`, member.cookie),
  ]);
  expect([issue.status, links.status]).toEqual([OK, OK]);
  return {
    issue: (await issue.json()) as IssueDetail,
    links: ((await links.json()) as IssueLinkList).items,
  };
}

const summary = (links: readonly IssueLink[]) =>
  links.map((link) => ({
    kind: link.kind,
    deleted: link.deleted,
    ...('pullRequest' in link ? { pullRequest: link.pullRequest } : {}),
  }));

beforeAll(async () => {
  scene = await startWorkContextScene();
}, CONTAINER_TIMEOUT_MS);

afterAll(() => scene.stop());

describe('get_work_context 응답', () => {
  const branch = 'feat/shared';
  let first: IssueRow;
  let second: IssueRow;
  let other: IssueRow;
  let docId: string;

  beforeAll(async () => {
    const { testDb, team, atlas, web, prdId } = scene;
    const repository = await createRepository(atlas, 'mobile');
    const [main, side, webBranch] = await Promise.all([
      createBranch(atlas, branch),
      createBranch(atlas, `feat/${ATLAS}-1-side`, repository.id),
      createBranch(web, branch),
    ]);
    const parent = await createIssueRow(atlas, PARENT_NUMBER);
    first = await linkedIssue(scene, main.id, 1);
    await testDb.db
      .tenant(team.id)
      .issue.update({ where: { id: first.id }, data: { parentId: parent.id } });
    await linkBranch(atlas, side.id, first.id);
    second = await createIssueRow(atlas, 2);
    await linkBranch(atlas, main.id, second.id);
    const removed = await createIssueRow(atlas, 3, { deleted: true });
    await linkBranch(atlas, main.id, removed.id);
    await fillIssue(atlas, removed);

    const goneDoc = await createDoc(atlas, '지운 문서', { deleted: true });
    const goneItem = await createRequirement(atlas, prdId, '지운 항목', true);
    await linkTargets(atlas, second.id, [
      {
        externalKind: 'github_issue',
        url: 'https://github.com/org/x/issues/7',
      },
      { anchorId: goneItem.id },
      { devDocId: goneDoc.id },
    ]);

    other = await createIssueRow(web, 1);
    await linkBranch(web, webBranch.id, other.id);
    await linkTargets(web, other.id, [
      {
        externalKind: 'github_pr',
        url: `https://github.com/org/${REPOSITORY}/pull/1`,
      },
    ]);
    docId = (await createDoc(atlas, '브랜치 설계', { branchId: main.id })).id;
    await createDoc(atlas, '지운 설계', { branchId: main.id, deleted: true });
    const traced = await createRequirement(atlas, prdId, '문서가 다룬 항목');
    await linkRequirementToDoc(atlas, traced.id, docId);
  });

  it('이슈 상세와 연결은 웹의 이슈 조회 · 연결 조회와 같다', async () => {
    const { body } = await workContext({ branch });
    const byId = new Map(body.issues.map((item) => [item.issue.id, item]));
    expect([...byId.keys()].sort()).toEqual(
      [first.id, second.id, other.id].sort(),
    );
    expect(byId.get(first.id)).toEqual(await webIssue(ATLAS, 1));
    expect(byId.get(second.id)).toEqual(await webIssue(ATLAS, 2));
    expect(byId.get(other.id)).toEqual(await webIssue(WEB, 1));

    expect(byId.get(first.id)?.issue).toMatchObject({
      key: 'ATLAS-1',
      parent: { key: `ATLAS-${PARENT_NUMBER}` },
      assignees: [{ userId: scene.member.id, name: '테스터' }],
      labels: [{ name: '가-1' }, { name: '나-1' }],
      claim: { user: { userId: scene.member.id } },
      children: [{ key: 'ATLAS-2001' }],
      lastUpdate: { kind: 'progress', actor: { userId: scene.member.id } },
      createdBy: { userId: scene.member.id, name: '테스터' },
    });
  });

  it('연결은 브랜치 · 이은 순서로 나오고, PR 상태는 레포를 이은 프로젝트에만 붙는다', async () => {
    const { body } = await workContext({ branch });
    const linksOf = (id: string) =>
      summary(body.issues.find(({ issue }) => issue.id === id)?.links ?? []);
    expect(linksOf(first.id)).toEqual([
      { kind: 'branch', deleted: false },
      { kind: 'branch', deleted: false },
      { kind: 'dev_doc', deleted: false },
      { kind: 'planning', deleted: false },
      {
        kind: 'github_pr',
        deleted: false,
        pullRequest: { state: 'merged', title: 'PR 1' },
      },
    ]);
    expect(linksOf(second.id)).toEqual([
      { kind: 'branch', deleted: false },
      { kind: 'github_issue', deleted: false, pullRequest: null },
      { kind: 'planning', deleted: true },
      { kind: 'dev_doc', deleted: true },
    ]);
    expect(linksOf(other.id)).toEqual([
      { kind: 'branch', deleted: false },
      { kind: 'github_pr', deleted: false, pullRequest: null },
    ]);
  });

  it('인계 · 최근 기록 · 브랜치 문서 · 기획 항목을 함께 주고 지운 이슈와 문서는 뺀다', async () => {
    const { body } = await workContext({ branch, projectKey: ATLAS });
    expect(body.query).toEqual({ branch, issueKey: null, projectKey: ATLAS });
    expect(body.projects.map(({ key }) => key)).toEqual([ATLAS]);
    expect(body.issues).toHaveLength(2);
    expect(body.lastHandoff).toMatchObject({
      summary: 'handoff 1',
      actor: { userId: scene.member.id, name: '테스터' },
    });
    expect(body.recentUpdates.map((update) => update.summary)).toEqual([
      'progress 1',
      'handoff 1',
    ]);
    expect(body.branchDocs).toMatchObject([
      { devDocId: docId, projectKey: ATLAS, title: '브랜치 설계' },
    ]);
    expect(body.linkedPlanningItems).toMatchObject([
      {
        label: '항목 1',
        code: 'FR-01',
        documentId: scene.prdId,
        documentType: 'prd',
      },
      { label: '지운 항목' },
      { label: '문서가 다룬 항목' },
    ]);
  });

  it('이슈는 넘긴 id 순서로 나오고, 범위를 확인한 프로젝트 밖의 이슈는 빠진다', async () => {
    const tenant = scene.testDb.db.tenant(scene.team.id);
    const project = {
      id: scene.team.projectDirectId,
      key: ATLAS,
      name: 'Atlas',
    };
    const orderOf = async (ids: string[]) =>
      (await loadWorkContextIssues(tenant, [project], ids)).issues.map(
        ({ issue }) => issue.id,
      );
    expect(await orderOf([first.id, other.id, second.id])).toEqual([
      first.id,
      second.id,
    ]);
    expect(await orderOf([second.id, first.id])).toEqual([second.id, first.id]);
  });

  it('이어진 이슈가 없으면 브랜치 이름 속 이슈 키로 찾는다', async () => {
    const { body } = await workContext({ branch: 'fix/atlas-2-typo' });
    expect(body.issues).toEqual([await webIssue(ATLAS, 2)]);
    expect(body.branchDocs).toEqual([]);
  });

  it('issueKey로 부르면 그 이슈와, 이슈에 이은 모든 브랜치의 문서를 준다', async () => {
    const { body } = await workContext({ issueKey: 'ATLAS-1' });
    expect(body.query).toEqual({
      branch: null,
      issueKey: 'ATLAS-1',
      projectKey: ATLAS,
    });
    expect(body.issues).toEqual([await webIssue(ATLAS, 1)]);
    expect(body.branchDocs.map(({ devDocId }) => devDocId)).toEqual([docId]);
    expect(body.linkedPlanningItems.map(({ label }) => label)).toEqual([
      '항목 1',
      '문서가 다룬 항목',
    ]);
    expect(await errorCode({ issueKey: 'ATLAS-3' })).toBe(
      ErrorCode.RequestNotFound,
    );
  });

  it('토큰이 허용하지 않은 프로젝트와 다른 팀의 이슈는 나오지 않는다', async () => {
    const { testDb, auth, team, member } = scene;
    const scoped = await readToken(auth, { team, member }, [
      team.projectOtherId,
    ]);
    const { body } = await workContext({ branch }, scoped);
    expect(body.issues.map(({ issue }) => issue.id)).toEqual([other.id]);
    expect(body.branchDocs).toEqual([]);
    expect(body.recentUpdates).toEqual([]);
    expect(body.linkedPlanningItems).toEqual([]);
    expect(await errorCode({ issueKey: 'ATLAS-1' }, scoped)).toBe(
      ErrorCode.AuthForbidden,
    );

    const ctx = { testDb, auth };
    const outsideTeam = await createTeam(ctx, '다른 팀');
    const outsider = await createMember(ctx, outsideTeam, 'member');
    const outside = await workContext(
      { branch },
      await readToken(auth, { team: outsideTeam, member: outsider }),
    );
    expect(outside.body.issues).toEqual([]);
    expect(outside.body.branchDocs).toEqual([]);
  });
});
