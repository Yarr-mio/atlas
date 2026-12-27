import { afterAll, beforeAll, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  addRepository,
  callProject,
  freshProject,
  problemOf,
} from './support/dev-doc-fixture.ts';
import {
  NOT_FOUND,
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

it('GitHub App 설정이 없으면 수동 등록만 되고 연결 · 웹훅 주소는 404다', async () => {
  const key = await freshProject(f, 'OFF');
  const { id } = await addRepository(f, key, {
    fullName: 'org/atlas-web',
    alias: 'FE',
  });
  const { cookie } = f.member;
  const list = await callProject(f, `${key}/repositories`, cookie);
  expect(await list.json()).toMatchObject({
    items: [{ source: 'manual' }],
    githubApp: null,
  });
  const start = await callProject(
    f,
    `${key}/repositories/${id}/github-app`,
    cookie,
    { method: 'POST' },
  );
  expect((await problemOf(start, NOT_FOUND)).code).toBe('github.app_disabled');
  const webhook = await fetch(`${auth.baseUrl}/github/webhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  expect(webhook.status).toBe(NOT_FOUND);
});
