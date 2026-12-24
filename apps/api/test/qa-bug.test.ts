import type { QaBugList, QaBugReport, QaTcWorkbook } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { jsonRequest } from './support/json-request.ts';
import {
  BAD_REQUEST,
  callQa,
  createQaCase,
  CREATED,
  NOT_FOUND,
  OK,
  OTHER_PROJECT_KEY,
  PROJECT_KEY,
  type QaCaseFixture,
  startQaCaseFixture,
  uniqueProjectKey,
} from './support/qa-case-fixture.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const CONCURRENT = 8;
const FORBIDDEN = 403;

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

function bugsUrl(projectKey = PROJECT_KEY, team = f.ws): string {
  return `${auth.baseUrl}/workspaces/${team}/projects/${projectKey}/qa-bugs`;
}

function callBugs(
  path: string,
  cookie: string,
  init: {
    method?: string;
    body?: unknown;
    projectKey?: string;
    team?: string;
  } = {},
): Promise<Response> {
  const { projectKey = PROJECT_KEY, team = f.ws, ...request } = init;
  return jsonRequest(`${bugsUrl(projectKey, team)}${path}`, cookie, request);
}

async function createBug(
  cookie: string,
  body: Record<string, unknown>,
  projectKey = PROJECT_KEY,
): Promise<QaBugReport> {
  const response = await callBugs('', cookie, {
    method: 'POST',
    body,
    projectKey,
  });
  expect(response.status).toBe(CREATED);
  return (await response.json()) as QaBugReport;
}

describe('버그 리포트 작성과 목록', () => {
  it('임시 저장은 제목만 있으면 작성 중이고 올리기는 기능 영역과 심각도가 필요하다', async () => {
    const missingTitle = await callBugs('', f.member.cookie, {
      method: 'POST',
      body: { kind: 'bug', intent: 'draft', title: '' },
    });
    expect(missingTitle.status).toBe(BAD_REQUEST);

    const draft = await createBug(f.member.cookie, {
      kind: 'bug',
      intent: 'draft',
      title: '초안',
    });
    expect(draft).toMatchObject({
      seq: 1,
      key: 'BUG-1',
      status: 'drafting',
      title: '초안',
    });

    const missing = await callBugs('', f.member.cookie, {
      method: 'POST',
      body: { kind: 'bug', intent: 'submit', title: '올리기' },
    });
    expect(missing.status).toBe(BAD_REQUEST);

    const submitted = await createBug(f.member.cookie, {
      kind: 'improvement',
      intent: 'submit',
      title: '정렬',
      featureArea: '홈',
      severity: 'improvement',
      wantedChange: '고를 수 있게',
    });
    expect(submitted.status).toBe('awaiting_fix');
    expect(submitted.wantedChange).toBe('고를 수 있게');
    expect(submitted.deviceInfo).toBeNull();
  });

  it('작성 중은 작성자만 목록과 단건에서 본다', async () => {
    const key = uniqueProjectKey('D');
    await jsonRequest(
      `${auth.baseUrl}/workspaces/${f.ws}/projects`,
      f.owner.cookie,
      { method: 'POST', body: { name: '초안', key } },
    );
    const draft = await createBug(
      f.member.cookie,
      { kind: 'bug', intent: 'draft', title: '내 초안' },
      key,
    );

    const mine = (await (
      await callBugs('?filter=all', f.member.cookie, { projectKey: key })
    ).json()) as QaBugList;
    expect(mine.items.map((item) => item.id)).toContain(draft.id);

    const others = (await (
      await callBugs('?filter=all', f.teammate.cookie, { projectKey: key })
    ).json()) as QaBugList;
    expect(others.items.map((item) => item.id)).not.toContain(draft.id);

    expect(
      (await callBugs(`/${draft.id}`, f.teammate.cookie, { projectKey: key }))
        .status,
    ).toBe(NOT_FOUND);
    expect(
      (await callBugs(`/${draft.id}`, f.member.cookie, { projectKey: key }))
        .status,
    ).toBe(OK);

    const stolen = await callBugs(`/${draft.id}`, f.teammate.cookie, {
      method: 'PATCH',
      projectKey: key,
      body: { kind: 'bug', intent: 'draft', title: '가로채기' },
    });
    expect(stolen.status).toBe(FORBIDDEN);
  });

  it('열림 필터는 완료, 보류, 작성 중을 뺀다', async () => {
    const key = uniqueProjectKey('O');
    await jsonRequest(
      `${auth.baseUrl}/workspaces/${f.ws}/projects`,
      f.owner.cookie,
      { method: 'POST', body: { name: '열림', key } },
    );
    await createBug(
      f.member.cookie,
      { kind: 'bug', intent: 'draft', title: '작성 중' },
      key,
    );
    const open = await createBug(
      f.member.cookie,
      {
        kind: 'bug',
        intent: 'submit',
        title: '수정 대기',
        featureArea: '홈',
        severity: 'major',
      },
      key,
    );
    await testDb.db.tenant(f.workspaceId).qaBugReport.update({
      where: { id: open.id },
      data: { status: 'done' },
    });
    const waiting = await createBug(
      f.member.cookie,
      {
        kind: 'bug',
        intent: 'submit',
        title: '열린 건',
        featureArea: '홈',
        severity: 'minor',
      },
      key,
    );

    const listed = (await (
      await callBugs('?filter=open', f.member.cookie, { projectKey: key })
    ).json()) as QaBugList;
    expect(listed.items.map((item) => item.id)).toEqual([waiting.id]);
  });

  it('동시에 만들어도 BUG 번호가 겹치지 않는다', async () => {
    const key = uniqueProjectKey('C');
    await jsonRequest(
      `${auth.baseUrl}/workspaces/${f.ws}/projects`,
      f.owner.cookie,
      { method: 'POST', body: { name: '동시', key } },
    );
    const responses = await Promise.all(
      Array.from({ length: CONCURRENT }, (_, index) =>
        callBugs('', f.member.cookie, {
          method: 'POST',
          projectKey: key,
          body: { kind: 'bug', intent: 'draft', title: `동시 ${index}` },
        }),
      ),
    );
    for (const response of responses) {
      expect(response.status).toBe(CREATED);
    }
    const created = await Promise.all(
      responses.map(async (response) => (await response.json()) as QaBugReport),
    );
    const seqs = created.map((item) => item.seq).sort((a, b) => a - b);
    expect(seqs).toEqual(
      Array.from({ length: CONCURRENT }, (_, index) => index + 1),
    );
  });

  it('다른 프로젝트 연결과 다른 워크스페이스 접근을 거절한다', async () => {
    const otherCase = await createQaCase(
      f,
      f.member.cookie,
      { name: '다른 프로젝트', assigneeIds: [f.member.id] },
      OTHER_PROJECT_KEY,
    );
    const workbookResponse = await callQa(
      f,
      `/${otherCase.id}/tc-workbook`,
      f.member.cookie,
      { method: 'POST', projectKey: OTHER_PROJECT_KEY },
    );
    expect(workbookResponse.status).toBe(CREATED);
    const workbook = (await workbookResponse.json()) as QaTcWorkbook;
    const sheet = workbook.content.sheets[0]!;
    const row = sheet.rows[0]!;

    const crossed = await callBugs('', f.member.cookie, {
      method: 'POST',
      body: {
        kind: 'bug',
        intent: 'draft',
        title: '다른 프로젝트 TC',
        links: [
          {
            kind: 'tc',
            qaCaseId: otherCase.id,
            sheetId: sheet.id,
            rowId: row.id,
          },
        ],
      },
    });
    expect(crossed.status).toBe(BAD_REQUEST);

    const created = await createBug(f.member.cookie, {
      kind: 'bug',
      intent: 'submit',
      title: '격리',
      featureArea: '홈',
      severity: 'major',
    });
    const otherTeam = await jsonRequest(
      `${bugsUrl(PROJECT_KEY, f.otherWs)}/${created.id}`,
      f.otherTeamMember.cookie,
    );
    expect(otherTeam.status).toBe(NOT_FOUND);
    const outsider = await callBugs(`/${created.id}`, f.outsider.cookie);
    expect(outsider.status).toBe(NOT_FOUND);
  });

  it('TC 연결은 시트와 행 ID로 저장하고 작성 당시 번호를 사본으로 둔다', async () => {
    const qaCase = await createQaCase(f, f.member.cookie, {
      name: 'TC 연결',
      assigneeIds: [f.member.id],
    });
    const workbookResponse = await callQa(
      f,
      `/${qaCase.id}/tc-workbook`,
      f.member.cookie,
      { method: 'POST' },
    );
    expect(workbookResponse.status).toBe(CREATED);
    const workbook = (await workbookResponse.json()) as QaTcWorkbook;
    const sheet = workbook.content.sheets[0]!;
    const row = sheet.rows[0]!;

    const created = await createBug(f.member.cookie, {
      kind: 'bug',
      intent: 'draft',
      title: 'TC에서 작성',
      qaCaseId: qaCase.id,
      links: [
        {
          kind: 'tc',
          qaCaseId: qaCase.id,
          sheetId: sheet.id,
          rowId: row.id,
        },
      ],
    });
    expect(created.qaCaseKey).toBe(qaCase.key);
    expect(created.links[0]).toMatchObject({
      kind: 'tc',
      sheetId: sheet.id,
      rowId: row.id,
      tcNumber: 'TC-01',
      label: `${qaCase.key} · TC-01`,
    });
  });
});
