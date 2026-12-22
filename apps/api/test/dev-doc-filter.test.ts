import {
  DEFAULT_DEV_DOC_FILTER,
  type DevDocFilter,
  type UpdateDevDocFilterInput,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  callProject,
  createBranch,
  createDevDoc,
  freshProject,
} from './support/dev-doc-fixture.ts';
import {
  BAD_REQUEST,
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

async function read(key: string): Promise<DevDocFilter> {
  const response = await callProject(
    f,
    `${key}/dev-doc-filter`,
    f.member.cookie,
  );
  expect(response.status).toBe(OK);
  return (await response.json()) as DevDocFilter;
}

async function update(
  key: string,
  body: UpdateDevDocFilterInput,
): Promise<DevDocFilter> {
  const response = await callProject(
    f,
    `${key}/dev-doc-filter`,
    f.member.cookie,
    { method: 'PATCH', body },
  );
  expect(response.status).toBe(OK);
  return (await response.json()) as DevDocFilter;
}

describe('트리 필터 기억(D-8)', () => {
  it('없으면 기본값, 저장하면 그 사용자 · 프로젝트만 기억한다', async () => {
    const key = await freshProject(f, 'R');
    const other = await freshProject(f, 'S');
    const url = `${key}/dev-doc-filter`;
    const initial = await callProject(f, url, f.member.cookie);
    expect(await initial.json()).toEqual(DEFAULT_DEV_DOC_FILTER);

    const saved = await update(key, {
      mine: true,
      showArchived: true,
      add: { statuses: ['todo', 'done'] },
    });
    const filter = {
      ...DEFAULT_DEV_DOC_FILTER,
      mine: true,
      statuses: ['todo', 'done'],
      showArchived: true,
    };
    expect(saved).toEqual(filter);
    expect(await (await callProject(f, url, f.member.cookie)).json()).toEqual(
      filter,
    );
    expect(await (await callProject(f, url, f.teammate.cookie)).json()).toEqual(
      DEFAULT_DEV_DOC_FILTER,
    );
    expect(
      await (
        await callProject(f, `${other}/dev-doc-filter`, f.member.cookie)
      ).json(),
    ).toEqual(DEFAULT_DEV_DOC_FILTER);

    for (const body of [{ add: { statuses: ['wip'] } }, {}]) {
      const invalid = await callProject(f, url, f.member.cookie, {
        method: 'PATCH',
        body,
      });
      expect(invalid.status).toBe(BAD_REQUEST);
    }
  });

  it('바뀐 칸만 저장해, 동시에 다른 것을 바꿔도 모두 남는다', async () => {
    const key = await freshProject(f, 'M');
    const names = ['feat/a', 'feat/b', 'feat/c', 'feat/d'];
    const ids: string[] = [];
    for (const name of names) {
      ids.push((await createBranch(f, key, { name })).id);
    }
    await Promise.all([
      ...ids.map((id) => update(key, { add: { collapsedBranchIds: [id] } })),
      update(key, { mine: true }),
      update(key, { add: { statuses: ['todo'] } }),
    ]);

    const merged = await read(key);
    expect(merged).toMatchObject({ mine: true, statuses: ['todo'] });
    expect([...merged.collapsedBranchIds].sort()).toEqual([...ids].sort());

    const opened = await update(key, {
      remove: { collapsedBranchIds: [ids[0]!] },
    });
    expect([...opened.collapsedBranchIds].sort()).toEqual(ids.slice(1).sort());
    expect(opened).toMatchObject({ mine: true, statuses: ['todo'] });
  });

  it('저장할 때 없는 폴더 · 문서가 없는 카테고리의 접힘 기록을 정리한다', async () => {
    const key = await freshProject(f, 'G');
    const doc = await createDevDoc(f, key, {
      branchName: 'feat/keep',
      category: 'plan',
      title: '남은 문서',
    });
    const branchId = doc.branch!.id;
    const kept = { branchId, category: 'plan' as const };
    const project = await testDb.db
      .tenant(f.workspaceId)
      .project.findFirstOrThrow({ where: { key }, select: { id: true } });
    await testDb.db.tenant(f.workspaceId).userPreference.create({
      data: {
        userId: f.member.id,
        key: `dev_docs.filter:${project.id}`,
        value: {
          ...DEFAULT_DEV_DOC_FILTER,
          collapsedBranchIds: [branchId, crypto.randomUUID()],
          collapsedCategories: [
            kept,
            { branchId, category: 'adr' },
            { branchId: crypto.randomUUID(), category: 'plan' },
          ],
        },
      },
    });

    await update(key, { mine: true });

    expect(await read(key)).toEqual({
      ...DEFAULT_DEV_DOC_FILTER,
      mine: true,
      collapsedBranchIds: [branchId],
      collapsedCategories: [kept],
    });
  });

  it('다른 팀 사람은 바꿀 수 없다(404)', async () => {
    const key = await freshProject(f, 'O');
    const response = await callProject(
      f,
      `${key}/dev-doc-filter`,
      f.otherTeamMember.cookie,
      { method: 'PATCH', body: { mine: true } },
    );
    expect(response.status).toBe(NOT_FOUND);
  });

  it('W11-03에 저장된 한 개짜리 설정도 여러 개 고른 모양으로 읽힌다', async () => {
    const key = await freshProject(f, 'L');
    const project = await testDb.db
      .tenant(f.workspaceId)
      .project.findFirstOrThrow({ where: { key }, select: { id: true } });
    const repositoryId = crypto.randomUUID();
    await testDb.db.tenant(f.workspaceId).userPreference.create({
      data: {
        userId: f.member.id,
        key: `dev_docs.filter:${project.id}`,
        value: {
          mine: true,
          status: 'in_progress',
          repositoryId,
          showArchived: false,
        },
      },
    });
    const read = await callProject(f, `${key}/dev-doc-filter`, f.member.cookie);
    expect(await read.json()).toEqual({
      ...DEFAULT_DEV_DOC_FILTER,
      mine: true,
      statuses: ['in_progress'],
      repositoryIds: [repositoryId],
    });
  });
});
