import { DEFAULT_DEV_DOC_FILTER } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { callProject, freshProject } from './support/dev-doc-fixture.ts';
import {
  BAD_REQUEST,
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

describe('트리 필터 기억(D-8)', () => {
  it('없으면 기본값, 저장하면 그 사용자 · 프로젝트만 기억한다', async () => {
    const key = await freshProject(f, 'R');
    const other = await freshProject(f, 'S');
    const url = `${key}/dev-doc-filter`;
    const initial = await callProject(f, url, f.member.cookie);
    expect(await initial.json()).toEqual(DEFAULT_DEV_DOC_FILTER);

    const filter = {
      mine: true,
      statuses: ['todo', 'done'],
      repositoryIds: [],
      showArchived: true,
      collapsedBranchIds: [crypto.randomUUID()],
      collapsedCategories: [
        { branchId: crypto.randomUUID(), category: 'work_log' },
      ],
    };
    const saved = await callProject(f, url, f.member.cookie, {
      method: 'PUT',
      body: filter,
    });
    expect(saved.status).toBe(OK);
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

    const invalid = await callProject(f, url, f.member.cookie, {
      method: 'PUT',
      body: { ...filter, statuses: ['wip'] },
    });
    expect(invalid.status).toBe(BAD_REQUEST);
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
