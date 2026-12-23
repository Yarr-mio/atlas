import {
  type DevDocHead,
  DevDocKind,
  devDocDate,
  ErrorCode,
  FIXED_DEV_DOC_KINDS,
  FIXED_DEV_DOC_NAME,
} from '@polaris/schema';
import { markdownTextOf, selectMarkdown } from '@polaris/doc-model';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connect, denialOf, waitFor } from './support/collab-client.ts';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  callCreateCommonDoc,
  callProject,
  callRenameDevDoc,
  createBranch,
  createCommonDevDoc,
  createDevDoc,
  freshProject,
  problemOf,
  readTree,
} from './support/dev-doc-fixture.ts';
import {
  BAD_REQUEST,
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

const STORE_TIMEOUT_MS = 20_000;
const BODY = '## 결정\n배포는 금요일';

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

async function readHead(key: string, devDocId: string): Promise<DevDocHead> {
  const response = await callProject(
    f,
    `${key}/dev-docs/${devDocId}`,
    f.member.cookie,
  );
  expect(response.status).toBe(OK);
  return (await response.json()) as DevDocHead;
}

async function apiSpecId(key: string): Promise<string> {
  const { common } = await readTree(f, key);
  const apiSpec = common.find(({ kind }) => kind === DevDocKind.enum.api_spec);
  if (!apiSpec) {
    throw new Error('API 명세가 없다');
  }
  return apiSpec.id;
}

describe('고정 문서 4종(CM-1 · D-14)', () => {
  it('새 프로젝트에 빈 고정 문서 4종이 순서대로 있고 구조화 본문 하나를 가진다', async () => {
    const key = await freshProject(f, 'F');

    const { common } = await readTree(f, key);

    expect(
      common.map(({ kind, title, fileName }) => ({ kind, title, fileName })),
    ).toEqual(
      FIXED_DEV_DOC_KINDS.map((kind) => ({
        kind,
        title: FIXED_DEV_DOC_NAME[kind],
        fileName: FIXED_DEV_DOC_NAME[kind],
      })),
    );
    const head = await readHead(key, await apiSpecId(key));
    expect(head).toMatchObject({
      kind: 'api_spec',
      path: '공통/API 명세',
      category: null,
      date: null,
      branch: null,
      repository: null,
      documents: { human: null, agent: null },
    });
    expect(head.documents.structured).not.toBeNull();
    const assignees = await testDb.db
      .tenant(f.workspaceId)
      .devDocAssignee.count({
        where: { devDocId: { in: common.map(({ id }) => id) } },
      });
    expect(assignees).toBe(0);
  });

  it('고정 문서는 이름을 바꿀 수 없고 휴지통에도 넣을 수 없다', async () => {
    const key = await freshProject(f, 'R');
    const apiSpec = await apiSpecId(key);

    const rename = await callRenameDevDoc(f, key, apiSpec, '새 이름');
    expect((await problemOf(rename, BAD_REQUEST)).code).toBe(
      ErrorCode.DevDocFixed,
    );
    const trash = await callProject(f, `${key}/trash`, f.member.cookie, {
      method: 'POST',
      body: { kind: 'dev_document', targetId: apiSpec },
    });
    expect(trash.ok).toBe(false);

    const head = await readHead(key, apiSpec);
    expect(head).toMatchObject({ title: 'API 명세', fileName: 'API 명세' });
  });

  it('고정 문서가 없던 프로젝트는 트리를 처음 읽을 때 채우고, 다시 읽어도 늘지 않는다', async () => {
    const otherTeam = { ...f, ws: f.otherWs };
    const cookie = f.otherTeamMember.cookie;

    await readTree(otherTeam, PROJECT_KEY, cookie);
    const { common } = await readTree(otherTeam, PROJECT_KEY, cookie);

    expect(common.map(({ kind }) => kind)).toEqual([...FIXED_DEV_DOC_KINDS]);
    const team = await testDb.db.global.workspace.findFirstOrThrow({
      where: { slug: f.otherWs },
    });
    const rows = await testDb.db.tenant(team.id).devDoc.findMany({
      where: { id: { in: common.map(({ id }) => id) } },
      select: { _count: { select: { documents: true } } },
    });
    expect(rows.map(({ _count }) => _count.documents)).toEqual([1, 1, 1, 1]);
  });
});

describe('자유 문서(5절 · D16)', () => {
  it('경로는 공통/날짜-slug, 본문 하나, 만든 사람이 담당, 트리는 고정 문서 다음', async () => {
    const key = await freshProject(f, 'C');
    const date = devDocDate(new Date());

    const doc = await createCommonDevDoc(f, key, '주간 회의록');

    expect(doc).toMatchObject({
      kind: 'markdown',
      title: '주간 회의록',
      fileName: `${date}-주간-회의록`,
      path: `공통/${date}-주간-회의록`,
      category: null,
      date,
      branch: null,
      repository: null,
      documents: { agent: null, structured: null },
    });
    expect(doc.documents.human).not.toBeNull();
    const assignees = await testDb.db
      .tenant(f.workspaceId)
      .devDocAssignee.findMany({ where: { devDocId: doc.id } });
    expect(assignees.map(({ userId }) => userId)).toEqual([f.member.id]);

    const again = await createCommonDevDoc(f, key, '주간 회의록');
    expect(again.path).toBe(`공통/${date}-주간-회의록-2`);
    const { common, branches } = await readTree(f, key);
    expect(common.map(({ kind }) => kind)).toEqual([
      ...FIXED_DEV_DOC_KINDS,
      'markdown',
      'markdown',
    ]);
    expect(
      common.slice(FIXED_DEV_DOC_KINDS.length).map(({ id }) => id),
    ).toEqual([doc.id, again.id]);
    expect(branches).toEqual([]);
  });

  it('트리 공통 문서 행에 담당 id · 상태를 싣는다(고정 문서는 담당 없음 · 상태 null)', async () => {
    const key = await freshProject(f, 'A');
    const doc = await createCommonDevDoc(f, key, '상태 메모');
    const patch = await callProject(
      f,
      `${key}/dev-docs/${doc.id}/properties`,
      f.member.cookie,
      { method: 'PATCH', body: { status: 'done' } },
    );
    expect(patch.status).toBe(OK);

    const { common } = await readTree(f, key);

    expect(common.find(({ id }) => id === doc.id)).toMatchObject({
      assigneeIds: [f.member.id],
      status: 'done',
    });
    for (const fixed of common.slice(0, FIXED_DEV_DOC_KINDS.length)) {
      expect(fixed).toMatchObject({ assigneeIds: [], status: null });
    }
  });

  it('고정 문서 이름은 쓸 수 없다', async () => {
    const key = await freshProject(f, 'N');
    const response = await callCreateCommonDoc(f, key, 'ERD');
    expect((await problemOf(response, BAD_REQUEST)).code).toBe(
      ErrorCode.DevDocNameReserved,
    );
  });

  it('이름을 바꾸면 날짜는 두고 파일명 · 본문 제목이 바뀐다(브랜치 문서도 같음)', async () => {
    const key = await freshProject(f, 'E');
    const date = devDocDate(new Date());
    const doc = await createCommonDevDoc(f, key, '메모');

    const response = await callRenameDevDoc(f, key, doc.id, '배포 메모');
    expect(response.status).toBe(OK);
    expect(await response.json()).toMatchObject({
      title: '배포 메모',
      fileName: `${date}-배포-메모`,
      path: `공통/${date}-배포-메모`,
    });
    const body = await testDb.db
      .tenant(f.workspaceId)
      .document.findFirstOrThrow({ where: { devDocId: doc.id } });
    expect(body.title).toBe('배포 메모');

    const branch = await createBranch(f, key, { name: 'feat/x' });
    const branchDoc = await createDevDoc(f, key, {
      branchId: branch.id,
      category: 'plan',
      title: '계획',
    });
    const renamed = await callRenameDevDoc(f, key, branchDoc.id, '배포 메모');
    expect(await renamed.json()).toMatchObject({
      path: `feat-x/Plan/${date}-배포-메모-2`,
    });
  });

  it('다른 팀 사람은 이 팀 프로젝트에 자유 문서를 만들거나 이름을 바꿀 수 없다', async () => {
    const doc = await createCommonDevDoc(f, PROJECT_KEY, '팀 A 메모');
    const outsider = f.otherTeamMember.cookie;

    const create = await callCreateCommonDoc(f, PROJECT_KEY, '침입', outsider);
    expect(create.status).toBe(NOT_FOUND);
    const rename = await callProject(
      f,
      `${PROJECT_KEY}/dev-docs/${doc.id}`,
      outsider,
      { method: 'PATCH', body: { title: '침입' } },
    );
    expect(rename.status).toBe(NOT_FOUND);
    const crossRename = await callProject(
      f,
      `${PROJECT_KEY}/dev-docs/${doc.id}`,
      outsider,
      { team: f.otherWs, method: 'PATCH', body: { title: '침입' } },
    );
    expect(crossRename.status).toBe(NOT_FOUND);
    expect((await readHead(PROJECT_KEY, doc.id)).title).toBe('팀 A 메모');
  });
});

describe('공통 문서 본문 협업 연결', () => {
  it('자유 문서 본문은 템플릿 없이 빈 채로 열리고, 저장하면 RDB Markdown 사본이 같다', async () => {
    const key = await freshProject(f, 'B');
    const doc = await createCommonDevDoc(f, key, '배포 메모');
    const documentId = doc.documents.human ?? '';

    const writer = await connect(auth.baseUrl, documentId, f.member.cookie);
    expect(selectMarkdown(writer.doc)).toBe('');
    markdownTextOf(writer.doc).insert(0, BODY);
    const saved = await waitFor(async () => {
      const row = await testDb.db
        .tenant(f.workspaceId)
        .documentContent.findUnique({ where: { documentId } });
      return row?.markdown === BODY;
    }, STORE_TIMEOUT_MS);
    writer.close();
    expect(saved).toBe(true);
  });

  it('고정 문서의 구조화 본문은 빈 문서로 열리고, 다른 팀 사람에게는 없다(W11-2)', async () => {
    const key = await freshProject(f, 'S');
    const head = await readHead(key, await apiSpecId(key));
    const documentId = head.documents.structured ?? '';
    const reader = await connect(auth.baseUrl, documentId, f.member.cookie);
    expect(selectMarkdown(reader.doc)).toBe('');
    reader.close();
    await expect(
      denialOf(auth.baseUrl, documentId, f.outsider.cookie),
    ).resolves.toBe('not_found');
  });
});
