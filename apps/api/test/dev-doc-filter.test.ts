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
      status: 'todo',
      repositoryId: null,
      showArchived: true,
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
      body: { ...filter, status: 'wip' },
    });
    expect(invalid.status).toBe(BAD_REQUEST);
  });
});
