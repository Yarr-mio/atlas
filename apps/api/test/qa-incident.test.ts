import type {
  QaIncident,
  QaIncidentDetail,
  QaIncidentList,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { writtenOn } from '@/modules/document/document-seed.service.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { jsonRequest, type JsonInit } from './support/json-request.ts';
import {
  BAD_REQUEST,
  createProject,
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
const UNAUTHENTICATED = 401;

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

function call(
  path: string,
  cookie: string,
  init: JsonInit & { projectKey?: string; team?: string } = {},
): Promise<Response> {
  const { projectKey = PROJECT_KEY, team = f.ws, ...request } = init;
  return jsonRequest(
    `${auth.baseUrl}/workspaces/${team}/projects/${projectKey}/qa-incidents${path}`,
    cookie,
    request,
  );
}

async function create(
  type: QaIncident['type'],
  title: string,
  projectKey = PROJECT_KEY,
): Promise<QaIncident> {
  const response = await call('', f.member.cookie, {
    method: 'POST',
    body: { type, title },
    projectKey,
  });
  expect(response.status).toBe(CREATED);
  return (await response.json()) as QaIncident;
}

async function detail(
  seq: number,
  projectKey = PROJECT_KEY,
): Promise<QaIncidentDetail> {
  const response = await call(`/by-seq/${seq}`, f.teammate.cookie, {
    projectKey,
  });
  expect(response.status).toBe(OK);
  return (await response.json()) as QaIncidentDetail;
}

async function list(
  cookie: string,
  init: { projectKey?: string; team?: string } = {},
): Promise<QaIncident[]> {
  const response = await call('', cookie, init);
  expect(response.status).toBe(OK);
  return ((await response.json()) as QaIncidentList).items;
}

describe('장애 리포트 만들기, 목록, 조회', () => {
  it('두 타입 모두 템플릿이 채워진 문서로 만들고 목록에서 다시 연다', async () => {
    const key = uniqueProjectKey('T');
    await createProject(f, key, '템플릿');
    const report = await create('report', ' 결제 지연 ', key);
    const retrospective = await create('retrospective', '결제 회고', key);
    expect(report).toMatchObject({
      seq: 1,
      key: 'INC-1',
      type: 'report',
      title: '결제 지연',
      createdBy: { userId: f.member.id },
    });

    const items = await list(f.teammate.cookie, { projectKey: key });
    expect(items).toEqual([retrospective, report]);

    const opened = await detail(report.seq, key);
    expect(opened).toMatchObject(report);
    expect(opened.content.info.doc_number).toBe('INC-1');
    expect(opened.content.info.author).toBe(
      `${writtenOn(new Date(report.createdAt))} / ${report.createdBy.name}`,
    );
    expect(opened.content.sections.map((section) => section.key)).toEqual([
      'summary',
      'timeline',
      'cause',
      'action',
      'prevention',
      'request',
    ]);

    const review = await detail(retrospective.seq, key);
    expect(review.content.info.held_on).toBe('');
    expect(review.content.sections.map((section) => section.key)).toEqual([
      'summary',
      'timeline',
      'cause',
      'review',
      'prevention',
    ]);
  });

  it('장애명이 비었거나 모르는 타입이면 거절한다', async () => {
    for (const body of [
      { type: 'report', title: '  ' },
      { type: 'incident', title: '장애' },
      { title: '장애' },
    ]) {
      const response = await call('', f.member.cookie, {
        method: 'POST',
        body,
      });
      expect(response.status).toBe(BAD_REQUEST);
    }
  });

  it('동시에 만들어도 INC 번호가 겹치지 않는다', async () => {
    const key = uniqueProjectKey('C');
    await createProject(f, key, '동시');
    const created = await Promise.all(
      Array.from({ length: CONCURRENT }, (_, index) =>
        create('report', `동시 ${index}`, key),
      ),
    );
    expect(created.map((item) => item.seq).sort((a, b) => a - b)).toEqual(
      Array.from({ length: CONCURRENT }, (_, index) => index + 1),
    );
  });
});

describe('장애 리포트 접근 차단', () => {
  it('팀원이 아니면 목록, 조회, 만들기가 모두 404다', async () => {
    const { seq } = await create('report', '접근 차단');
    for (const { cookie } of [f.outsider, f.otherTeamMember]) {
      expect((await call('', cookie)).status).toBe(NOT_FOUND);
      expect((await call(`/by-seq/${seq}`, cookie)).status).toBe(NOT_FOUND);
      const written = await call('', cookie, {
        method: 'POST',
        body: { type: 'report', title: '침입' },
      });
      expect(written.status).toBe(NOT_FOUND);
    }
    expect((await call('', '')).status).toBe(UNAUTHENTICATED);
  });

  it('다른 팀과 다른 프로젝트에는 보이지 않는다', async () => {
    const { seq } = await create('report', '우리 팀 장애');
    const otherTeam = { team: f.otherWs };
    expect(await list(f.otherTeamMember.cookie, otherTeam)).toEqual([]);
    expect(
      (await call(`/by-seq/${seq}`, f.otherTeamMember.cookie, otherTeam))
        .status,
    ).toBe(NOT_FOUND);

    const otherProject = { projectKey: OTHER_PROJECT_KEY };
    expect(await list(f.member.cookie, otherProject)).toEqual([]);
    expect(
      (await call(`/by-seq/${seq}`, f.member.cookie, otherProject)).status,
    ).toBe(NOT_FOUND);
  });
});
