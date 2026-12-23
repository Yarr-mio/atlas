import {
  type DevDocHead,
  ErrorCode,
  type RenameDevDocResult,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import { denialOf } from './support/collab-client.ts';
import {
  appendBody,
  backlinkIds,
  bodyBecomes,
  newDoc,
  STORE_TIMEOUT_MS,
} from './support/dev-doc-body.ts';
import {
  callProject,
  callRenameDevDoc,
  freshProject,
  problemOf,
  readTree,
} from './support/dev-doc-fixture.ts';
import {
  BAD_REQUEST,
  CREATED,
  NOT_FOUND,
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

const NO_CONTENT = 204;
const DEV_DOCUMENT = 'dev_document';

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

function trash(key: string, targetId: string, cookie = f.member.cookie) {
  return callProject(f, `${key}/trash`, cookie, {
    method: 'POST',
    body: { kind: DEV_DOCUMENT, targetId },
  });
}

async function restore(key: string, trashItemId: string): Promise<void> {
  const response = await callProject(
    f,
    `${key}/trash/${trashItemId}/restore`,
    f.member.cookie,
    { method: 'POST' },
  );
  expect(response.status).toBe(NO_CONTENT);
}

async function treeDocIds(key: string): Promise<string[]> {
  const tree = await readTree(f, key);
  return [
    ...tree.common.map(({ id }) => id),
    ...tree.branches.flatMap(({ docs }) => docs.map(({ id }) => id)),
  ];
}

async function searchText(key: string, q: string): Promise<string> {
  const response = await fetch(
    `${auth.baseUrl}/workspaces/${f.ws}/search?q=${encodeURIComponent(q)}&project=${key}`,
    { headers: { cookie: f.member.cookie } },
  );
  expect(response.status).toBe(OK);
  return JSON.stringify(await response.json());
}

describe('휴지통(W11 결정 4)', () => {
  it(
    '옮기면 트리 · 검색 · 협업 연결에서 빠지고 링크가 끊기며, 되살리면 다시 이어진다',
    async () => {
      const key = await freshProject(f, 'T');
      const target = await newDoc(f, key, '휴지통 대상 문서');
      const source = await newDoc(f, key, '링크를 건 문서');
      await appendBody(f, source.documents.human!, `\n[[${target.fileName}]]`);
      expect(await backlinkIds(f, key, target.id)).toEqual([source.id]);

      const moved = await trash(key, target.id);
      expect(moved.status).toBe(CREATED);
      const item = (await moved.json()) as { id: string; label: string };
      expect(item.label).toBe(target.fileName);

      expect(await treeDocIds(key)).not.toContain(target.id);
      expect(await searchText(key, '휴지통 대상')).not.toContain(target.id);
      await expect(
        denialOf(auth.baseUrl, target.documents.human!, f.member.cookie),
      ).resolves.toBe('not_found');
      const head = await callProject(
        f,
        `${key}/dev-docs/${target.id}`,
        f.member.cookie,
      );
      expect(head.status).toBe(NOT_FOUND);

      await restore(key, item.id);
      expect(await treeDocIds(key)).toContain(target.id);
      expect(await searchText(key, '휴지통 대상')).toContain(target.id);
      expect(await backlinkIds(f, key, target.id)).toEqual([source.id]);
    },
    STORE_TIMEOUT_MS * 2,
  );

  it(
    '링크한 문서가 휴지통에 있는 동안 대상 이름이 바뀌어도, 되살리면 링크가 새 이름으로 이어진다',
    async () => {
      const key = await freshProject(f, 'W');
      const target = await newDoc(f, key, '바뀔 대상');
      const source = await newDoc(f, key, '휴지통에 갈 출발');
      const body = source.documents.human!;
      await appendBody(f, body, `\n[[${target.fileName}]]`);
      const item = (await (await trash(key, source.id)).json()) as {
        id: string;
      };

      const response = await callRenameDevDoc(f, key, target.id, '바뀐 대상');
      const renamed = (await response.json()) as RenameDevDocResult;
      expect(renamed.linksRewritten).toBe(true);
      expect(await backlinkIds(f, key, target.id)).toEqual([]);

      await restore(key, item.id);
      expect(await bodyBecomes(f, body, `[[${renamed.fileName}]]`)).toBe(true);
      expect(await backlinkIds(f, key, target.id)).toEqual([source.id]);
    },
    STORE_TIMEOUT_MS * 2,
  );

  it('되살릴 때 같은 파일명이 있으면 -2를 붙이고, 그 이름의 링크는 새로 생긴 문서에 남는다', async () => {
    const key = await freshProject(f, 'D');
    const old = await newDoc(f, key, '같은 이름');
    const moved = await trash(key, old.id);
    const item = (await moved.json()) as { id: string };
    const fresh = await newDoc(f, key, '같은 이름');
    expect(fresh.fileName).toBe(old.fileName);

    await restore(key, item.id);

    const restored = await callProject(
      f,
      `${key}/dev-docs/${old.id}`,
      f.member.cookie,
    );
    expect(((await restored.json()) as DevDocHead).fileName).toBe(
      `${old.fileName}-2`,
    );
  });

  it('고정 문서는 휴지통에 넣을 수 없다', async () => {
    const key = await freshProject(f, 'X');
    const apiSpec = (await readTree(f, key)).common[0]!;
    const response = await trash(key, apiSpec.id);
    expect((await problemOf(response, BAD_REQUEST)).code).toBe(
      ErrorCode.DevDocFixed,
    );
    expect(await treeDocIds(key)).toContain(apiSpec.id);
  });

  it('완전 삭제하면 문서와 본문이 사라진다', async () => {
    const key = await freshProject(f, 'P');
    const doc = await newDoc(f, key, '지울 문서');
    const item = (await (await trash(key, doc.id)).json()) as { id: string };

    const response = await callProject(
      f,
      `${key}/trash/${item.id}`,
      f.owner.cookie,
      { method: 'DELETE' },
    );

    expect(response.status).toBe(NO_CONTENT);
    expect(await tenant().devDoc.count({ where: { id: doc.id } })).toBe(0);
    expect(await tenant().document.count({ where: { devDocId: doc.id } })).toBe(
      0,
    );
  });

  it('다른 팀 사람은 이 팀 개발 문서를 휴지통에 넣을 수 없다(404)', async () => {
    const doc = await newDoc(f, PROJECT_KEY, '팀 A 휴지통');
    const outsider = f.otherTeamMember.cookie;
    expect((await trash(PROJECT_KEY, doc.id, outsider)).status).toBe(NOT_FOUND);
    const crossTeam = await callProject(f, `${PROJECT_KEY}/trash`, outsider, {
      team: f.otherWs,
      method: 'POST',
      body: { kind: DEV_DOCUMENT, targetId: doc.id },
    });
    expect(crossTeam.status).toBe(NOT_FOUND);
    expect(await treeDocIds(PROJECT_KEY)).toContain(doc.id);
  });
});
