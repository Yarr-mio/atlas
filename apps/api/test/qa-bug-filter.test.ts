import type { QaBugList, QaBugReport, QaTcWorkbook } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  BAD_REQUEST,
  callQa,
  createQaCase,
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

describe('버그 리포트 TC 필터', () => {
  it('그 TC 행이 연결된 리포트만 상태와 상관없이 남긴다', async () => {
    const qaCase = await createQaCase(f, f.member.cookie, {
      name: 'TC 필터',
      assigneeIds: [f.member.id],
    });
    const opened = await callQa(
      f,
      `/${qaCase.id}/tc-workbook`,
      f.member.cookie,
      { method: 'POST' },
    );
    const workbook = (await opened.json()) as QaTcWorkbook;
    const sheet = workbook.content.sheets[0]!;
    const rowId = sheet.rows[0]!.id;
    const linked = async (title: string): Promise<string> => {
      const created = await callBugs('', {
        method: 'POST',
        body: {
          kind: 'bug',
          intent: 'submit',
          title,
          featureArea: '홈',
          severity: 'major',
          links: [
            { kind: 'tc', qaCaseId: qaCase.id, sheetId: sheet.id, rowId },
          ],
        },
      });
      expect(created.status).toBe(CREATED);
      return ((await created.json()) as QaBugReport).id;
    };
    const first = await linked('첫 리포트');
    const done = await linked('완료된 리포트');
    await submitBug('연결 없음');
    await testDb.db.tenant(f.workspaceId).qaBugReport.update({
      where: { id: done },
      data: { status: 'done' },
    });

    expect(await listedIds(`?tcRowId=${rowId}`)).toEqual([done, first]);
    expect(await listedIds(`?tcRowId=${qaCase.id}`)).toEqual([]);
    expect((await callBugs('?tcRowId=TC-01')).status).toBe(BAD_REQUEST);
  });
});
