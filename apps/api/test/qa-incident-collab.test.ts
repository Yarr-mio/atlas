import {
  checkQaIncident,
  qaIncidentSectionBody,
  selectQaIncidentInfo,
  selectQaIncidentSections,
  setQaIncidentInfo,
  toggleQaIncidentChoice,
} from '@polaris/doc-model';
import {
  CollabSignal,
  CollabSignalType,
  QA_INCIDENT_FIELD_NODE,
  QA_INCIDENT_INFO_MAX,
  type QaIncident,
  qaIncidentCollabName,
  type QaIncidentDetail,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { RevocationBus, RevocationKind } from '@/infra/realtime/index.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  type CollabClient,
  connect,
  denialOf,
  waitFor,
} from './support/collab-client.ts';
import { jsonRequest, type JsonInit } from './support/json-request.ts';
import {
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

const STORE_TIMEOUT_MS = 30_000;
const GRADE = 'grade_2';
const SYSTEM = '결제';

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

function call(path: string, init: JsonInit = {}): Promise<Response> {
  return jsonRequest(
    `${auth.baseUrl}/workspaces/${f.ws}/projects/${PROJECT_KEY}/qa-incidents${path}`,
    f.member.cookie,
    init,
  );
}

async function create(type: QaIncident['type']): Promise<QaIncident> {
  const response = await call('', {
    method: 'POST',
    body: { type, title: '결제 지연' },
  });
  expect(response.status).toBe(CREATED);
  return (await response.json()) as QaIncident;
}

async function saved(seq: number): Promise<QaIncidentDetail> {
  const response = await call(`/by-seq/${seq}`);
  expect(response.status).toBe(OK);
  return (await response.json()) as QaIncidentDetail;
}

function open(incident: QaIncident, cookie: string): Promise<CollabClient> {
  return connect(auth.baseUrl, qaIncidentCollabName(incident.id), cookie);
}

/** 첫 절 본문 끝에 글과 칸을 든 문단 추가 */
function writeParagraph(
  doc: Y.Doc,
  text: string,
  kind = 'date',
  value = '2026-12-25',
): void {
  const [section] = selectQaIncidentSections(doc, 'report');
  const body = section && qaIncidentSectionBody(doc, section.id);
  const paragraph = new Y.XmlElement('paragraph');
  const field = new Y.XmlElement(QA_INCIDENT_FIELD_NODE);
  field.setAttribute('kind', kind);
  field.setAttribute('value', value);
  paragraph.insert(0, [new Y.XmlText(text), field]);
  body?.insert(body.length, [paragraph]);
}

function rejectedCount(client: CollabClient): number {
  return client.stateless.filter(
    (payload) =>
      CollabSignal.parse(JSON.parse(payload)).type ===
      CollabSignalType.enum.store_rejected,
  ).length;
}

describe('장애 리포트 함께 편집과 자동 저장', () => {
  it(
    '두 사람이 고친 본문, 문서 정보, 체크박스가 모두 저장되고 다시 열린다',
    async () => {
      const incident = await create('report');
      const left = await open(incident, f.member.cookie);
      const right = await open(incident, f.teammate.cookie);
      writeParagraph(left.doc, '첫 사용자 ');
      writeParagraph(right.doc, '둘째 사용자 ');
      setQaIncidentInfo(left.doc, 'system', '결제 서버');
      toggleQaIncidentChoice(right.doc, {
        type: 'report',
        key: 'grade',
        choice: GRADE,
      });
      await waitFor(() => selectQaIncidentInfo(left.doc).grade === GRADE);
      left.close();
      right.close();

      const detail = await waitFor(async () => {
        const item = await saved(incident.seq);
        const text = JSON.stringify(item.content);
        return text.includes('첫 사용자') && text.includes('둘째 사용자')
          ? item
          : null;
      });
      expect(detail.content.info).toMatchObject({
        doc_number: incident.key,
        system: '결제 서버',
        grade: GRADE,
      });
      expect(detail.updatedAt > incident.updatedAt).toBe(true);
      expect(detail.content.sections[0]?.body.at(-1)).toMatchObject({
        content: [
          {},
          {
            type: QA_INCIDENT_FIELD_NODE,
            attrs: { kind: 'date', value: '2026-12-25' },
          },
        ],
      });

      const reopened = await open(incident, f.teammate.cookie);
      const check = checkQaIncident(reopened.doc, 'report');
      expect(check.ok && check.content).toEqual(detail.content);
      reopened.close();
    },
    STORE_TIMEOUT_MS,
  );

  it(
    '검증에 맞지 않는 내용은 저장하지 않고 알리며, 고치면 다시 저장한다',
    async () => {
      const incident = await create('report');
      const client = await open(incident, f.member.cookie);
      setQaIncidentInfo(
        client.doc,
        'system',
        '가'.repeat(QA_INCIDENT_INFO_MAX + 1),
      );
      await waitFor(() => rejectedCount(client) > 0);
      expect((await saved(incident.seq)).content.info.system).toBe('');

      setQaIncidentInfo(client.doc, 'system', SYSTEM);
      await waitFor(
        async () => (await saved(incident.seq)).content.info.system === SYSTEM,
      );
      client.close();
    },
    STORE_TIMEOUT_MS,
  );
});

describe('장애 리포트 협업 연결 차단', () => {
  it('로그인하지 않은 사람, 팀 밖, 다른 팀, 없는 문서는 거절한다', async () => {
    const incident = await create('retrospective');
    const name = qaIncidentCollabName(incident.id);
    expect(await denialOf(auth.baseUrl, name, null)).toBe('unauthenticated');
    for (const { cookie } of [f.outsider, f.otherTeamMember]) {
      expect(await denialOf(auth.baseUrl, name, cookie)).toBe('not_found');
    }
    for (const missing of [crypto.randomUUID(), 'INC-1']) {
      expect(
        await denialOf(
          auth.baseUrl,
          qaIncidentCollabName(missing),
          f.member.cookie,
        ),
      ).toBe('not_found');
    }
  });

  it(
    '팀에서 빠지면 열린 연결을 닫는다',
    async () => {
      const client = await open(await create('report'), f.teammate.cookie);
      auth.app.get(RevocationBus).revoke({
        kind: RevocationKind.Membership,
        workspaceId: f.workspaceId,
        userId: f.teammate.id,
      });
      await waitFor(() => client.closes.length > 0);
      client.close();
    },
    STORE_TIMEOUT_MS,
  );
});
