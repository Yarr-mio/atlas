import { type DevDocProperties, ErrorCode } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  callProject,
  createBranch,
  createDevDoc,
  freshProject,
  problemOf,
  readTree,
} from './support/dev-doc-fixture.ts';
import {
  BAD_REQUEST,
  NO_CONTENT,
  NOT_FOUND,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

let testDb: TestDatabase;
let auth: AuthApp;
let f: QaCaseFixture;

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  f = await startQaCaseFixture(testDb, auth);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

async function properties(
  path: string,
  init: Parameters<typeof callProject>[3] = {},
  cookie = f.member.cookie,
): Promise<DevDocProperties> {
  const response = await callProject(f, `${path}/properties`, cookie, init);
  expect(response.status).toBe(OK);
  return (await response.json()) as DevDocProperties;
}

/** 공통 고정 문서는 W11-04가 만든다. 여기서는 DB에 바로 둔다 */
async function commonDoc(projectKey: string): Promise<string> {
  const tenant = testDb.db.tenant(f.workspaceId);
  const project = await tenant.project.findFirstOrThrow({
    where: { key: projectKey },
  });
  const doc = await tenant.devDoc.create({
    data: {
      workspaceId: f.workspaceId,
      projectId: project.id,
      kind: 'api_spec',
      slug: 'api-명세',
      fileName: 'API 명세',
      title: 'API 명세',
    },
  });
  return doc.id;
}

describe('속성 패널(D-3)', () => {
  it('시스템 속성 · 자유 속성 · 폴더 담당을 돌려주고 준 칸만 저장한다', async () => {
    const key = await freshProject(f, 'P');
    const doc = await createDevDoc(f, key, {
      branchName: 'feat/12-saved',
      category: 'plan',
      title: '저장 계획',
    });
    const path = `${key}/dev-docs/${doc.id}`;
    expect(await properties(path)).toMatchObject({
      devDocId: doc.id,
      kind: 'markdown',
      repository: null,
      branch: { name: 'feat/12-saved', status: 'active' },
      category: 'plan',
      date: doc.date,
      statusApplies: true,
      status: null,
      tags: [],
      assignees: { scope: 'folder', people: [{ userId: f.member.id }] },
    });

    const saved = await properties(
      path,
      { method: 'PATCH', body: { status: 'in-progress', tags: ['api'] } },
      f.teammate.cookie,
    );
    expect(saved).toMatchObject({ status: 'in-progress', tags: ['api'] });
    const tagsOnly = await properties(path, {
      method: 'PATCH',
      body: { tags: ['api', '저장'] },
    });
    expect(tagsOnly).toMatchObject({
      status: 'in-progress',
      tags: ['api', '저장'],
    });

    const tree = await readTree(f, key);
    expect(tree.branches[0]?.docs[0]).toMatchObject({ status: 'in-progress' });

    const cleared = await properties(path, {
      method: 'PATCH',
      body: { status: null },
    });
    expect(cleared.status).toBeNull();
  });

  it('status 값 · 태그를 검증한다', async () => {
    const key = await freshProject(f, 'V');
    const doc = await createDevDoc(f, key, {
      branchName: 'feat/v',
      category: 'design',
      title: '검증',
    });
    for (const body of [
      { status: 'wip' },
      { tags: ['a', 'a'] },
      { tags: [''] },
      {},
    ]) {
      const response = await callProject(
        f,
        `${key}/dev-docs/${doc.id}/properties`,
        f.member.cookie,
        { method: 'PATCH', body },
      );
      expect(response.status).toBe(BAD_REQUEST);
    }
  });

  it('고정 문서는 status가 없고 담당은 문서에 단다(팀원만)', async () => {
    const key = await freshProject(f, 'C');
    const id = await commonDoc(key);
    const path = `${key}/dev-docs/${id}`;
    expect(await properties(path)).toMatchObject({
      kind: 'api_spec',
      branch: null,
      category: null,
      statusApplies: false,
      status: null,
      assignees: { scope: 'document', people: [] },
    });
    const status = await callProject(f, `${path}/properties`, f.member.cookie, {
      method: 'PATCH',
      body: { status: 'done' },
    });
    expect((await problemOf(status, BAD_REQUEST)).code).toBe(
      ErrorCode.DevDocStatusUnsupported,
    );

    const added = await callProject(
      f,
      `${path}/assignees/${f.teammate.id}`,
      f.member.cookie,
      { method: 'PUT' },
    );
    expect(added.status).toBe(NO_CONTENT);
    expect((await properties(path)).assignees.people).toMatchObject([
      { userId: f.teammate.id },
    ]);
    const outsider = await callProject(
      f,
      `${path}/assignees/${f.outsider.id}`,
      f.member.cookie,
      { method: 'PUT' },
    );
    expect((await problemOf(outsider, BAD_REQUEST)).code).toBe(
      ErrorCode.DevDocAssigneeNotMember,
    );
    const removed = await callProject(
      f,
      `${path}/assignees/${f.teammate.id}`,
      f.member.cookie,
      { method: 'DELETE' },
    );
    expect(removed.status).toBe(NO_CONTENT);
    expect((await properties(path)).assignees.people).toEqual([]);
  });

  it('브랜치 폴더 문서에는 문서 담당을 달 수 없다', async () => {
    const key = await freshProject(f, 'F');
    const doc = await createDevDoc(f, key, {
      branchName: 'feat/f',
      category: 'design',
      title: '폴더 담당',
    });
    const response = await callProject(
      f,
      `${key}/dev-docs/${doc.id}/assignees/${f.teammate.id}`,
      f.member.cookie,
      { method: 'PUT' },
    );
    expect((await problemOf(response, BAD_REQUEST)).code).toBe(
      ErrorCode.DevDocAssigneeOnFolder,
    );
  });
});

describe('브랜치 폴더 담당 · 보관(D-7)', () => {
  it('팀원을 담당으로 더하고 빼고, 보관해도 문서는 편집된다', async () => {
    const key = await freshProject(f, 'B');
    const branch = await createBranch(f, key, { name: 'feat/b' });
    const doc = await createDevDoc(f, key, {
      branchId: branch.id,
      category: 'plan',
      title: '보관 뒤 편집',
    });
    const assignees = `${key}/dev-branches/${branch.id}/assignees`;
    const added = await callProject(
      f,
      `${assignees}/${f.teammate.id}`,
      f.member.cookie,
      { method: 'PUT' },
    );
    expect(added.status).toBe(NO_CONTENT);
    expect((await readTree(f, key)).branches[0]?.assignees).toHaveLength(2);
    const outsider = await callProject(
      f,
      `${assignees}/${f.outsider.id}`,
      f.member.cookie,
      { method: 'PUT' },
    );
    expect((await problemOf(outsider, BAD_REQUEST)).code).toBe(
      ErrorCode.DevDocAssigneeNotMember,
    );
    await callProject(f, `${assignees}/${f.member.id}`, f.member.cookie, {
      method: 'DELETE',
    });
    expect((await readTree(f, key)).branches[0]?.assignees).toMatchObject([
      { userId: f.teammate.id },
    ]);

    const archived = await callProject(
      f,
      `${key}/dev-branches/${branch.id}`,
      f.member.cookie,
      { method: 'PATCH', body: { status: 'archived' } },
    );
    expect(archived.status).toBe(OK);
    expect(await archived.json()).toMatchObject({ status: 'archived' });
    expect((await readTree(f, key)).branches[0]?.status).toBe('archived');
    const edited = await properties(`${key}/dev-docs/${doc.id}`, {
      method: 'PATCH',
      body: { status: 'done' },
    });
    expect(edited).toMatchObject({
      status: 'done',
      branch: { status: 'archived' },
    });
  });
});

describe('다른 팀 데이터', () => {
  it('다른 팀 사람은 속성 · 담당 · 폴더 · 필터를 못 다룬다', async () => {
    const key = await freshProject(f, 'T');
    const doc = await createDevDoc(f, key, {
      branchName: 'feat/t',
      category: 'design',
      title: '팀 문서',
    });
    const outsider = f.otherTeamMember.cookie;
    for (const [path, method, body] of [
      [`${key}/dev-docs/${doc.id}/properties`, 'GET', undefined],
      [`${key}/dev-docs/${doc.id}/properties`, 'PATCH', { tags: ['x'] }],
      [`${key}/dev-branches/${doc.branch.id}`, 'PATCH', { status: 'archived' }],
      [
        `${key}/dev-branches/${doc.branch.id}/assignees/${f.otherTeamMember.id}`,
        'PUT',
        undefined,
      ],
      [`${key}/dev-doc-filter`, 'GET', undefined],
    ] as const) {
      const response = await callProject(f, path, outsider, { method, body });
      expect(response.status).toBe(NOT_FOUND);
    }
    const ownTeam = await callProject(
      f,
      `ATLAS/dev-docs/${doc.id}/properties`,
      outsider,
      { team: f.otherWs },
    );
    expect(ownTeam.status).toBe(NOT_FOUND);
  });
});
