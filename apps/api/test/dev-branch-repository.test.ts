import {
  type DevBranch,
  type DevDocExternalLinkList,
  type DevDocHead,
  type DevDocProperties,
  ErrorCode,
  SseEntity,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  addRepository,
  callProject,
  createBranch,
  createDevDoc,
  freshProject,
  problemOf,
  readTree,
} from './support/dev-doc-fixture.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  BAD_REQUEST,
  CREATED,
  NO_CONTENT,
  NOT_FOUND,
  OK,
  type QaCaseFixture,
  startQaCaseFixture,
} from './support/qa-case-fixture.ts';
import { SseReader } from './support/sse-reader.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const CONFLICT = 409;
const WEB = { fullName: 'org/web', alias: 'FE' };
const API = { fullName: 'org/api', alias: 'BE' };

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

function patchBranch(
  projectKey: string,
  branchId: string,
  body: Record<string, unknown>,
  init: { cookie?: string; team?: string } = {},
): Promise<Response> {
  const { cookie = f.member.cookie, team } = init;
  return callProject(f, `${projectKey}/dev-branches/${branchId}`, cookie, {
    method: 'PATCH',
    body,
    ...(team === undefined ? {} : { team }),
  });
}

async function readJson<T>(path: string): Promise<T> {
  const response = await callProject(f, path, f.member.cookie);
  expect(response.status).toBe(OK);
  return (await response.json()) as T;
}

/** 폴더별 레포 별칭 */
async function aliases(
  projectKey: string,
): Promise<Record<string, string | null>> {
  const { branches } = await readTree(f, projectKey);
  return Object.fromEntries(
    branches.map(({ id, repository }) => [id, repository?.alias ?? null]),
  );
}

describe('브랜치 폴더의 레포 바꾸기(D-7)', () => {
  it('레포 없음 → 레포 → 다른 레포: 안의 문서 속성 · 머리 · PR 경고가 새 레포 기준이 되고 담당은 그대로다', async () => {
    const key = await freshProject(f, 'M');
    const doc = await createDevDoc(f, key, {
      branchName: 'feat/login',
      category: 'design',
      title: '로그인 설계',
    });
    const second = await createDevDoc(f, key, {
      branchName: 'feat/login',
      category: 'plan',
      title: '로그인 계획',
    });
    const branchId = doc.branch?.id ?? '';
    const path = `${key}/dev-docs/${doc.id}`;
    const link = await callProject(
      f,
      `${path}/external-links`,
      f.member.cookie,
      {
        method: 'POST',
        body: { url: `https://github.com/${WEB.fullName}/pull/7` },
      },
    );
    expect(link.status).toBe(CREATED);
    const otherRepository = async () =>
      (
        await readJson<DevDocExternalLinkList>(`${path}/external-links`)
      ).items.map((item) => item.otherRepository);
    const web = await addRepository(f, key, WEB);
    const api = await addRepository(f, key, API);
    expect(await aliases(key)).toEqual({ [branchId]: null });

    const moved = await patchBranch(key, branchId, { repositoryId: web.id });
    expect(moved.status).toBe(OK);
    expect(await moved.json()).toMatchObject({
      id: branchId,
      status: 'active',
      repository: { id: web.id, alias: WEB.alias },
    });
    expect(await otherRepository()).toEqual([false]);

    const again = await patchBranch(
      key,
      branchId,
      { repositoryId: api.id },
      { cookie: f.teammate.cookie },
    );
    expect(again.status).toBe(OK);
    expect(await aliases(key)).toEqual({ [branchId]: API.alias });
    expect(await otherRepository()).toEqual([true]);
    for (const id of [doc.id, second.id]) {
      const properties = await readJson<DevDocProperties>(
        `${key}/dev-docs/${id}/properties`,
      );
      expect(properties).toMatchObject({
        repository: { id: api.id, fullName: API.fullName },
        branch: { id: branchId, name: 'feat/login' },
        assignees: { people: [{ userId: f.member.id }] },
      });
      const head = await readJson<DevDocHead>(`${key}/dev-docs/${id}`);
      expect(head.repository).toMatchObject({ id: api.id, alias: API.alias });
    }
  });

  it('바꾸면 팀에 dev_doc SSE를 보낸다', async () => {
    const key = await freshProject(f, 'S');
    const branch = await createBranch(f, key, { name: 'feat/sse' });
    const repo = await addRepository(f, key, WEB);
    const stream = new SseReader(
      await jsonRequest(
        `${auth.baseUrl}/workspaces/${f.ws}/events`,
        f.teammate.cookie,
      ),
    );
    try {
      await patchBranch(key, branch.id, { repositoryId: repo.id });
      const { found } = await stream.until(
        (event) => event.entity === SseEntity.enum.dev_doc,
      );
      expect(found).toMatchObject({ id: branch.id, op: 'updated' });
    } finally {
      await stream.cancel();
    }
  });

  it('고를 레포에 같은 이름 폴더가 있으면(보관 포함) 409이고 아무것도 안 바뀐다', async () => {
    const key = await freshProject(f, 'T');
    const loose = await createBranch(f, key, { name: 'feat/same' });
    const web = await addRepository(f, key, WEB);
    const taken = await createBranch(f, key, {
      name: 'feat/same',
      repositoryId: web.id,
    });
    const before = { [loose.id]: null, [taken.id]: WEB.alias };
    for (const status of ['active', 'archived']) {
      expect((await patchBranch(key, taken.id, { status })).status).toBe(OK);
      const response = await patchBranch(key, loose.id, {
        repositoryId: web.id,
        status: 'archived',
      });
      expect((await problemOf(response, CONFLICT)).code).toBe(
        ErrorCode.DevBranchTaken,
      );
      expect(await aliases(key)).toEqual(before);
      const tree = await readTree(f, key);
      expect(tree.branches.find(({ id }) => id === loose.id)?.status).toBe(
        'active',
      );
    }
  });

  it('같은 이름 폴더 둘을 동시에 한 레포로 옮기면 하나만 되고 다른 하나는 409다', async () => {
    const key = await freshProject(f, 'C');
    const loose = await createBranch(f, key, { name: 'feat/race' });
    const web = await addRepository(f, key, WEB);
    const api = await addRepository(f, key, API);
    const inWeb = await createBranch(f, key, {
      name: 'feat/race',
      repositoryId: web.id,
    });
    const responses = await Promise.all(
      [loose, inWeb].map(({ id }) =>
        patchBranch(key, id, { repositoryId: api.id }),
      ),
    );
    expect(responses.map(({ status }) => status).sort()).toEqual([
      OK,
      CONFLICT,
    ]);
    const moved = Object.values(await aliases(key));
    expect(moved.filter((alias) => alias === API.alias)).toHaveLength(1);
  });

  it('다른 프로젝트 레포 · 해제한 레포는 404이고, 빈 값 · null은 400이다', async () => {
    const key = await freshProject(f, 'N');
    const branch = await createBranch(f, key, { name: 'feat/n' });
    const removed = await addRepository(f, key, WEB);
    const remove = await callProject(
      f,
      `${key}/repositories/${removed.id}`,
      f.member.cookie,
      { method: 'DELETE' },
    );
    expect(remove.status).toBe(NO_CONTENT);
    const foreign = await addRepository(f, await freshProject(f, 'O'), API);
    for (const repositoryId of [removed.id, foreign.id]) {
      const response = await patchBranch(key, branch.id, { repositoryId });
      expect(response.status).toBe(NOT_FOUND);
    }
    for (const body of [{}, { repositoryId: null }]) {
      const response = await patchBranch(key, branch.id, body);
      expect(response.status).toBe(BAD_REQUEST);
    }
    expect(await aliases(key)).toEqual({ [branch.id]: null });
  });

  it('status만 보내면 레포는 그대로고, 지금 레포를 다시 골라도 된다', async () => {
    const key = await freshProject(f, 'K');
    const web = await addRepository(f, key, WEB);
    const branch = await createBranch(f, key, { name: 'feat/k' });
    const archived = await patchBranch(key, branch.id, { status: 'archived' });
    expect((await archived.json()) as DevBranch).toMatchObject({
      status: 'archived',
      repository: { id: web.id },
    });
    const same = await patchBranch(key, branch.id, { repositoryId: web.id });
    expect(same.status).toBe(OK);
    expect((await same.json()) as DevBranch).toMatchObject({
      status: 'archived',
      repository: { id: web.id },
    });
  });

  it('다른 팀 사람은 못 바꾼다', async () => {
    const key = await freshProject(f, 'X');
    const branch = await createBranch(f, key, { name: 'feat/x' });
    const web = await addRepository(f, key, WEB);
    const cookie = f.otherTeamMember.cookie;
    for (const team of [f.ws, f.otherWs]) {
      const response = await patchBranch(
        key,
        branch.id,
        { repositoryId: web.id },
        { cookie, team },
      );
      expect(response.status).toBe(NOT_FOUND);
    }
    expect(await aliases(key)).toEqual({ [branch.id]: null });
  });
});
