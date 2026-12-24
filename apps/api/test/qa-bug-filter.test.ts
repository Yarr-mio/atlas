import type { QaBugList, QaBugReport } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  BAD_REQUEST,
  CREATED,
  OK,
  PROJECT_KEY,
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

function callBugs(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<Response> {
  return jsonRequest(
    `${auth.baseUrl}/workspaces/${f.ws}/projects/${PROJECT_KEY}/qa-bugs${path}`,
    f.member.cookie,
    init,
  );
}

async function submitBug(title: string, assigneeId?: string): Promise<string> {
  const created = await callBugs('', {
    method: 'POST',
    body: {
      kind: 'bug',
      intent: 'submit',
      title,
      featureArea: '홈',
      severity: 'major',
    },
  });
  expect(created.status).toBe(CREATED);
  const { id } = (await created.json()) as QaBugReport;
  if (assigneeId) {
    const assigned = await callBugs(`/${id}/assign`, {
      method: 'POST',
      body: { assigneeId },
    });
    expect(assigned.status).toBe(CREATED);
  }
  return id;
}

async function listedIds(query: string): Promise<string[]> {
  const response = await callBugs(query);
  expect(response.status).toBe(OK);
  const list = (await response.json()) as QaBugList;
  return list.items.map((item) => item.id);
}

describe('버그 리포트 담당 필터', () => {
  it('그 사람이 맡은 리포트만 남기고 상태 필터와 함께 적용한다', async () => {
    const waiting = await submitBug('담당 열림', f.teammate.id);
    const done = await submitBug('담당 완료', f.teammate.id);
    const other = await submitBug('다른 담당', f.owner.id);
    const unassigned = await submitBug('담당 없음');
    await testDb.db.tenant(f.workspaceId).qaBugReport.update({
      where: { id: done },
      data: { status: 'done' },
    });

    const mine = `assigneeId=${f.teammate.id}`;
    expect(await listedIds(`?filter=open&${mine}`)).toEqual([waiting]);
    expect(await listedIds(`?filter=all&${mine}`)).toEqual([done, waiting]);
    expect(await listedIds(`?status=done&${mine}`)).toEqual([done]);
    expect(await listedIds('?filter=all')).toEqual([
      unassigned,
      other,
      done,
      waiting,
    ]);
  });

  it('담당 값이 사용자 id 형식이 아니면 거절한다', async () => {
    expect((await callBugs('?assigneeId=all')).status).toBe(BAD_REQUEST);
  });
});
