import { addPrdRow } from '@polaris/doc-model';
import { DevDocStatus, ErrorCode, type SseEvent } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { connect, waitFor } from './support/collab-client.ts';
import { newDoc } from './support/dev-doc-body.ts';
import {
  callProject,
  freshProject,
  problemOf,
  readTree,
} from './support/dev-doc-fixture.ts';
import {
  addFr,
  addScreen,
  callAssign,
  callDevLinks,
  devLinks,
  linkDevDoc,
  planningDraft,
  projectWithFr,
} from './support/dev-link-fixture.ts';
import {
  BAD_REQUEST,
  NO_CONTENT,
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

/** 겹친 upsert는 드물게 부딪혀(약 1%) 여러 항목에 되풀이한다 */
const RACE_ITEMS = 40;
/** 요청 240개라 혼자 돌아도 3초 넘게 걸린다. 전체 검사에서 기본 5초를 넘기지 않게 */
const RACE_TIMEOUT_MS = 30_000;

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

const tenant = () => testDb.db.tenant(f.workspaceId);

describe('기획 항목의 개발 문서 · 상태 (CD-5 · CD-6)', () => {
  it('FR마다 연결된 개발 문서와 상태를 주고, 연결이 없는 FR도 빈 줄로 준다', async () => {
    const { key, prd, itemKey } = await projectWithFr(f, 'L');
    const bare = addFr(prd, '공고 삭제');
    const doing = await newDoc(f, key, '저장 API');
    const blank = await newDoc(f, key, '저장 화면');
    const apiSpec = (await readTree(f, key)).common[0]!;
    await tenant().devDoc.update({
      where: { id: doing.id },
      data: { properties: { status: DevDocStatus.options[0], tags: [] } },
    });
    for (const id of [doing.id, blank.id, apiSpec.id]) {
      linkDevDoc(prd, itemKey, id);
    }
    await prd.save();

    const items = await devLinks(f, key, prd.documentId);
    expect(items).toHaveLength(2);
    const linked = items.find((item) => item.itemKey === itemKey)!;
    expect(linked.assignee).toBeNull();
    expect(new Map(linked.devDocs.map((doc) => [doc.devDocId, doc]))).toEqual(
      new Map([
        [
          doing.id,
          {
            devDocId: doing.id,
            title: '저장 API',
            fileName: doing.fileName,
            status: DevDocStatus.options[0],
            deleted: false,
          },
        ],
        [blank.id, expect.objectContaining({ status: null, deleted: false })],
        [apiSpec.id, expect.objectContaining({ status: null })],
      ]),
    );
    expect(items.find((item) => item.itemKey === bare)).toEqual({
      itemKey: bare,
      assignee: null,
      devDocs: [],
    });
  });

  it('화면 설계는 최상위 프레임만 나온다 (CD-4)', async () => {
    const key = await freshProject(f, 'S');
    const screens = await planningDraft(f, key, 'screens');
    const { screen } = addScreen(screens, '로그인');
    await screens.save();
    const items = await devLinks(f, key, screens.documentId);
    expect(items.map((item) => item.itemKey)).toEqual([screen]);
  });

  it('다른 프로젝트의 개발 문서를 가리키면 끊긴 링크다', async () => {
    const { key, prd, itemKey } = await projectWithFr(f, 'B');
    const foreign = await newDoc(f, await freshProject(f, 'BO'), '남의 문서');
    linkDevDoc(prd, itemKey, foreign.id);
    await prd.save();
    const link = await tenant().link.findFirstOrThrow({
      where: { source: { documentId: prd.documentId } },
    });
    expect(link).toMatchObject({
      targetAnchorId: null,
      targetDevDocId: foreign.id,
    });
    const [item] = await devLinks(f, key, prd.documentId);
    expect(item?.devDocs).toEqual([
      expect.objectContaining({
        devDocId: foreign.id,
        deleted: true,
        title: '',
      }),
    ]);
  });

  it('개발 문서 anchor가 섞여도 연결 후보 · 대상 확인 · 들어온 연결 · 재검토 · 검색이 그대로 열린다', async () => {
    const { key, prd, itemKey } = await projectWithFr(f, 'N');
    const doc = await newDoc(f, key, '널 문서 확인');
    linkDevDoc(prd, itemKey, doc.id);
    await prd.save();
    const cookie = f.member.cookie;
    const items = [{ documentId: doc.id, itemKey: doc.id }];
    const post = { method: 'POST', body: { items } };
    const responses = await Promise.all([
      callProject(
        f,
        `${key}/link-targets?q=${encodeURIComponent('널 문서')}`,
        cookie,
      ),
      callProject(f, `${key}/link-targets/lookup`, cookie, post),
      callProject(f, `${key}/link-targets/incoming`, cookie, post),
      callProject(
        f,
        `${key}/link-reviews?documentId=${prd.documentId}`,
        cookie,
      ),
    ]);
    for (const response of responses) {
      expect(response.status).toBe(OK);
      expect(await response.json()).toEqual({ items: [] });
    }
    const search = await fetch(
      `${auth.baseUrl}/workspaces/${f.ws}/search?q=${encodeURIComponent('널 문서')}&project=${key}`,
      { headers: { cookie } },
    );
    expect(search.status).toBe(OK);
    expect(JSON.stringify(await search.json())).not.toContain('"anchorKind"');
  });
});

describe('개발 담당 (CD-3 · CD-4)', () => {
  it('한 명을 지정 · 교체 · 해제하고, 바뀌면 투영 이벤트로 알린다', async () => {
    const { key, prd, item } = await projectWithFr(f, 'A');
    const events: SseEvent[] = [];
    const stop = auth.app
      .get(RealtimeBus)
      .subscribe(f.workspaceId, (event) => events.push(event));
    for (const person of [f.member, f.teammate]) {
      expect(
        (await callAssign(f, key, { ...item, userId: person.id })).status,
      ).toBe(NO_CONTENT);
      const [row] = await devLinks(f, key, prd.documentId);
      expect(row?.assignee?.id).toBe(person.id);
    }
    expect((await callAssign(f, key, { ...item, userId: null })).status).toBe(
      NO_CONTENT,
    );
    stop();
    expect((await devLinks(f, key, prd.documentId))[0]?.assignee).toBeNull();
    expect(events).toContainEqual(
      expect.objectContaining({ entity: 'projection', docId: prd.documentId }),
    );
  });

  it(
    '처음 지정하는 요청이 겹쳐도 모두 성공하고 담당은 한 명이다',
    async () => {
      const { key, prd } = await projectWithFr(f, 'AR');
      const items = Array.from({ length: RACE_ITEMS }, (_, index) =>
        addFr(prd, `FR ${index}`),
      );
      await prd.save();
      for (const itemKey of items) {
        const responses = await Promise.all(
          [
            f.member,
            f.teammate,
            f.member,
            f.teammate,
            f.member,
            f.teammate,
          ].map(({ id }) =>
            callAssign(f, key, {
              documentId: prd.documentId,
              itemKey,
              userId: id,
            }),
          ),
        );
        expect(new Set(responses.map(({ status }) => status))).toEqual(
          new Set([NO_CONTENT]),
        );
      }
      const rows = await devLinks(f, key, prd.documentId);
      expect(rows.filter(({ assignee }) => assignee !== null)).toHaveLength(
        RACE_ITEMS,
      );
    },
    RACE_TIMEOUT_MS,
  );

  it('방금 만들어 아직 저장되지 않은 FR에도 바로 지정된다', async () => {
    const { key, prd } = await projectWithFr(f, 'NW');
    const { documentId } = prd;
    const client = await connect(auth.baseUrl, documentId, f.member.cookie);
    try {
      const itemKey = addPrdRow(client.doc, 'functional');
      await waitFor(() => !client.provider.hasUnsyncedChanges);
      const item = { documentId, itemKey, userId: f.teammate.id };
      expect((await callAssign(f, key, item)).status).toBe(NO_CONTENT);
      expect(await devLinks(f, key, documentId)).toContainEqual(
        expect.objectContaining({
          itemKey,
          assignee: expect.objectContaining({ id: f.teammate.id }) as unknown,
        }),
      );
    } finally {
      client.close();
    }
  });

  it('팀원이 아니면 400, 팀에서 빠지면 담당이 풀린다', async () => {
    const { key, prd, item } = await projectWithFr(f, 'M');
    const denied = await callAssign(f, key, { ...item, userId: f.outsider.id });
    expect((await problemOf(denied, BAD_REQUEST)).code).toBe(
      ErrorCode.DevDocAssigneeNotMember,
    );
    const member = await tenant().workspaceMember.create({
      data: {
        workspaceId: f.workspaceId,
        userId: f.outsider.id,
        role: 'member',
      },
    });
    await callAssign(f, key, { ...item, userId: member.userId });
    const removed = await fetch(
      `${auth.baseUrl}/workspaces/${f.ws}/members/${member.userId}`,
      { method: 'DELETE', headers: { cookie: f.owner.cookie } },
    );
    expect(removed.ok).toBe(true);
    expect((await devLinks(f, key, prd.documentId))[0]?.assignee).toBeNull();
  });

  it('정책 행 · 화면 요소에는 달 수 없고(400), 없는 항목 · 다른 프로젝트 · 다른 팀은 404', async () => {
    const { key, item } = await projectWithFr(f, 'U');
    const screens = await planningDraft(f, key, 'screens');
    const { element } = addScreen(screens, '로그인');
    await screens.save();
    const inner = { documentId: screens.documentId, itemKey: element };
    const denied = await callAssign(f, key, { ...inner, userId: f.member.id });
    expect((await problemOf(denied, BAD_REQUEST)).code).toBe(
      ErrorCode.DevLinkItemUnsupported,
    );

    const missing = { ...item, itemKey: randomUUID() };
    const other = await freshProject(f, 'UO');
    const outsider = f.otherTeamMember.cookie;
    const refused = await Promise.all([
      callAssign(f, key, { ...missing, userId: f.member.id }),
      callAssign(f, other, { ...item, userId: f.member.id }),
      callAssign(f, key, { ...item, userId: f.member.id }, outsider),
      callDevLinks(f, other, item.documentId),
      callDevLinks(f, key, item.documentId, outsider),
    ]);
    expect(refused.map(({ status }) => status)).toEqual(
      refused.map(() => NOT_FOUND),
    );
  });
});
