import {
  addPolicyTable,
  addPrdRow,
  addScreenNode,
  ensureSchemaVersion,
  importPolicyCsv,
  linkItems,
  selectPolicyTable,
  setPolicyCell,
  setScreenClickAction,
} from '@polaris/doc-model';
import type { LinkReviewList, PlanningKind } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import { DocumentSeedService } from '@/modules/document/document-seed.service.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import { linkStatus } from '@/modules/projection/link-status.ts';
import {
  type AuthApp,
  cookieHeader,
  startAuthApp,
} from './support/auth-app.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const KEY = 'REVIEW';
const SERVER = 'server';
const PHONE = { x: 0, y: 0, width: 390, height: 844 };
const BOX = { x: 24, y: 612, width: 292, height: 44 };
const ROW_CODE = 'A-1';

let testDb: TestDatabase;
let auth: AuthApp;
let store: DocumentStoreService;

interface Draft {
  target: StoreTarget;
  doc: Y.Doc;
}

interface Project {
  ws: string;
  cookie: string;
  drafts: Record<'prd' | 'policy' | 'screens', Draft>;
}

async function project(): Promise<Project> {
  const ws = `team-${randomUUID().slice(0, 8)}`;
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: ws, name: '팀' },
  });
  const tenant = testDb.db.tenant(workspace.id);
  const { id: projectId } = await tenant.project.create({
    data: { workspaceId: workspace.id, key: KEY, name: '재검토' },
  });
  const user = await testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name: '민석' },
  });
  await tenant.workspaceMember.create({
    data: { workspaceId: workspace.id, userId: user.id, role: 'member' },
  });
  const token = await auth.app.get(SessionService).create(user.id, null);
  const draft = async (type: PlanningKind): Promise<Draft> => {
    const document = await tenant.document.create({
      data: { workspaceId: workspace.id, projectId, type },
    });
    const target: StoreTarget = {
      workspaceId: workspace.id,
      projectId,
      documentId: document.id,
      documentType: type,
    };
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    await auth.app.get(DocumentSeedService).seed(target, doc, SERVER);
    return { target, doc };
  };
  return {
    ws,
    cookie: cookieHeader({ [AuthCookie.Session]: token }),
    drafts: {
      prd: await draft('prd'),
      policy: await draft('policy'),
      screens: await draft('screens'),
    },
  };
}

async function save(draft: Draft): Promise<void> {
  await expect(store.store(draft.target, draft.doc)).resolves.toEqual({
    ok: true,
  });
}

function call(owner: Project, path: string, body?: unknown) {
  return fetch(
    `${auth.baseUrl}/workspaces/${owner.ws}/projects/${KEY}/link-reviews${path}`,
    {
      method: body === undefined ? 'GET' : 'POST',
      headers: { cookie: owner.cookie, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  );
}

async function reviews(owner: Project, draft: Draft): Promise<LinkReviewList> {
  const res = await call(owner, `?documentId=${draft.target.documentId}`);
  expect(res.status).toBe(200);
  return (await res.json()) as LinkReviewList;
}

async function badged(owner: Project, draft: Draft): Promise<string[]> {
  return (await reviews(owner, draft)).items.map((item) => item.itemKey);
}

async function acknowledge(owner: Project, draft: Draft): Promise<void> {
  const { items } = await reviews(owner, draft);
  const res = await call(owner, '/acknowledge', {
    reason: 'csv_overwrite',
    linkIds: items.flatMap((item) => item.linkIds),
  });
  expect(res.status).toBe(204);
}

/** 정책 정의표: 표 하나, 코드 A-1 행 */
function policyRow(doc: Y.Doc): { tableId: string; rowId: string } {
  const { tableId, rowId } = addPolicyTable(doc, {
    title: '회원',
    at: { x: 0, y: 0 },
  });
  const [code, name] = selectPolicyTable(doc, tableId)!.columns;
  setPolicyCell(doc, { rowId: rowId!, columnId: code!.id }, ROW_CODE);
  setPolicyCell(doc, { rowId: rowId!, columnId: name!.id }, '가입');
  return { tableId, rowId: rowId! };
}

/** CSV로 A-1 행을 덮어쓴다(POL-10) */
function overwrite(doc: Y.Doc, tableId: string, name: string): void {
  importPolicyCsv(doc, {
    target: { tableId },
    source: { header: [], rows: [[ROW_CODE, name]] },
    overwrite: new Set([0]),
  });
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  store = auth.app.get(DocumentStoreService);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('"바뀜" 배지 · 확인함 (TR-7 ② · POL-10 · AC-PE-15)', () => {
  it('CSV 덮어쓰기 → 연결된 FR · 화면에 배지(연결 방향 무관), 확인함으로 그 항목만 지우고 다시 덮어쓰면 다시 뜬다', async () => {
    const owner = await project();
    const { prd, policy, screens } = owner.drafts;
    const { tableId, rowId } = policyRow(policy.doc);
    await save(policy);

    const frame = addScreenNode(screens.doc, {
      type: 'frame',
      parent: null,
      rect: PHONE,
      name: '가입',
    })!;
    const button = addScreenNode(screens.doc, {
      type: 'rectangle',
      parent: frame,
      rect: BOX,
      name: '가입 버튼',
    })!;
    const toRow = {
      targetDocument: policy.target.documentId,
      targetItem: rowId,
    };
    linkItems(screens.doc, { source: button, ...toRow });
    await save(screens);

    const fr = addPrdRow(prd.doc, 'functional', SERVER);
    linkItems(prd.doc, { source: fr, ...toRow });
    await save(prd);

    linkItems(policy.doc, {
      source: rowId,
      targetDocument: screens.target.documentId,
      targetItem: frame,
    });
    await save(policy);
    expect(await badged(owner, prd)).toEqual([]);
    expect(await badged(owner, screens)).toEqual([]);

    overwrite(policy.doc, tableId, '가입 조건');
    await save(policy);
    const [review] = (await reviews(owner, prd)).items;
    expect(review).toMatchObject({
      itemKey: fr,
      reason: 'csv_overwrite',
      changed: { itemKey: rowId, code: ROW_CODE, label: '가입 조건' },
    });
    expect(await badged(owner, screens)).toEqual([frame]);

    await acknowledge(owner, prd);
    expect(await badged(owner, prd)).toEqual([]);
    expect(await badged(owner, screens)).toEqual([frame]);
    await save(prd);
    expect(await badged(owner, prd)).toEqual([]);

    overwrite(policy.doc, tableId, '가입 조건');
    await save(policy);
    expect(await badged(owner, prd)).toEqual([fr]);
    expect(await badged(owner, screens)).toEqual([frame]);
  });

  it('덮어쓴 뒤에 단 연결에는 배지가 없다', async () => {
    const owner = await project();
    const { prd, policy } = owner.drafts;
    const { tableId, rowId } = policyRow(policy.doc);
    overwrite(policy.doc, tableId, '가입 조건');
    await save(policy);
    const fr = addPrdRow(prd.doc, 'functional', SERVER);
    linkItems(prd.doc, {
      source: fr,
      targetDocument: policy.target.documentId,
      targetItem: rowId,
    });
    await save(prd);
    expect(await badged(owner, prd)).toEqual([]);
  });

  it('화면 요소의 클릭 동작만 바뀌면 해시는 바뀌어도(재검토 판정) 배지는 없다', async () => {
    const owner = await project();
    const { prd, screens } = owner.drafts;
    const frame = addScreenNode(screens.doc, {
      type: 'frame',
      parent: null,
      rect: PHONE,
      name: '목록',
    })!;
    const button = addScreenNode(screens.doc, {
      type: 'rectangle',
      parent: frame,
      rect: BOX,
      name: '뒤로 버튼',
    })!;
    await save(screens);
    const fr = addPrdRow(prd.doc, 'functional', SERVER);
    linkItems(prd.doc, {
      source: fr,
      targetDocument: screens.target.documentId,
      targetItem: button,
    });
    linkItems(prd.doc, {
      source: fr,
      targetDocument: screens.target.documentId,
      targetItem: frame,
    });
    await save(prd);

    setScreenClickAction(screens.doc, button, { action: 'back' });
    await save(screens);
    const link = await testDb.db
      .tenant(prd.target.workspaceId)
      .link.findFirstOrThrow({
        where: { target: { itemKey: button } },
        include: { target: true },
      });
    expect(linkStatus(link, link.target)).toBe('needs_review');
    expect(await badged(owner, prd)).toEqual([]);
  });

  it('다른 프로젝트의 문서를 물으면 비어 있고, 다른 팀은 404', async () => {
    const owner = await project();
    const stranger = await project();
    const res = await call(
      owner,
      `?documentId=${stranger.drafts.prd.target.documentId}`,
    );
    expect(res.status).toBe(200);
    expect(((await res.json()) as LinkReviewList).items).toEqual([]);
    const other = await fetch(
      `${auth.baseUrl}/workspaces/${stranger.ws}/projects/${KEY}/link-reviews?documentId=${randomUUID()}`,
      { headers: { cookie: owner.cookie } },
    );
    expect(other.status).toBe(404);
  });
});
