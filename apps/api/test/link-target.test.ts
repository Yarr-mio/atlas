import type { AnchorKind, LinkTargetList, PlanningKind } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SessionService } from '@/modules/auth/session.service.ts';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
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

const KEY = 'LINK';
const HASH = 'hash';

let testDb: TestDatabase;
let auth: AuthApp;

interface Team {
  ws: string;
  workspaceId: string;
  projectId: string;
  member: string;
  documents: Map<PlanningKind, string>;
}

let mine: Team;
let other: Team;

async function signedIn(workspaceId: string): Promise<string> {
  const user = await testDb.db.global.user.create({
    data: { email: `${randomUUID()}@example.com`, name: '민석' },
  });
  await testDb.db.tenant(workspaceId).workspaceMember.create({
    data: { workspaceId, userId: user.id, role: 'member' },
  });
  const token = await auth.app.get(SessionService).create(user.id, null);
  return cookieHeader({ [AuthCookie.Session]: token });
}

async function team(): Promise<Team> {
  const ws = `team-${randomUUID().slice(0, 8)}`;
  const workspace = await testDb.db.global.workspace.create({
    data: { slug: ws, name: '팀' },
  });
  const tenant = testDb.db.tenant(workspace.id);
  const project = await tenant.project.create({
    data: { workspaceId: workspace.id, key: KEY, name: '연결' },
  });
  const documents = new Map<PlanningKind, string>();
  for (const type of ['prd', 'policy', 'screens'] as const) {
    const document = await tenant.document.create({
      data: { workspaceId: workspace.id, projectId: project.id, type },
    });
    documents.set(type, document.id);
  }
  return {
    ws,
    workspaceId: workspace.id,
    projectId: project.id,
    member: await signedIn(workspace.id),
    documents,
  };
}

interface AnchorSeed {
  type: PlanningKind;
  kind: AnchorKind;
  label: string;
  code?: string;
  deleted?: boolean;
}

async function anchor(
  owner: Team,
  { type, kind, label, code, deleted = false }: AnchorSeed,
): Promise<string> {
  const itemKey = randomUUID();
  await testDb.db.tenant(owner.workspaceId).anchor.create({
    data: {
      workspaceId: owner.workspaceId,
      documentId: owner.documents.get(type) ?? '',
      itemKey,
      kind,
      label,
      code: code ?? null,
      contentHash: HASH,
      deleted,
    },
  });
  return itemKey;
}

function call(
  owner: Team,
  cookie: string,
  path = '',
  body?: unknown,
): Promise<Response> {
  return fetch(
    `${auth.baseUrl}/workspaces/${owner.ws}/projects/${KEY}/link-targets${path}`,
    {
      method: body === undefined ? 'GET' : 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  );
}

async function labels(query: string, owner = mine): Promise<string[]> {
  const res = await call(owner, owner.member, query);
  expect(res.status).toBe(200);
  const list = (await res.json()) as LinkTargetList;
  return list.items.map((item) => item.label);
}

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  mine = await team();
  other = await team();
  await anchor(mine, {
    type: 'prd',
    kind: 'requirement',
    label: '공고 저장',
    code: 'FR-01',
  });
  await anchor(mine, { type: 'prd', kind: 'section', label: '1. 개요' });
  await anchor(mine, {
    type: 'policy',
    kind: 'policy_row',
    label: '회원 보관',
    code: 'REQ-SV-011',
  });
  await anchor(mine, {
    type: 'policy',
    kind: 'policy_row',
    label: '지운 정책',
    code: 'REQ-SV-012',
    deleted: true,
  });
  await anchor(mine, {
    type: 'screens',
    kind: 'screen',
    label: '공고 상세',
    code: 'SCR-012',
  });
  await anchor(mine, {
    type: 'screens',
    kind: 'screen_element',
    label: '공고 저장 버튼',
  });
  await anchor(mine, {
    type: 'screens',
    kind: 'description_pin',
    label: '저장 선택',
  });
  await anchor(other, {
    type: 'policy',
    kind: 'policy_row',
    label: '남의 팀 저장 정책',
    code: 'REQ-SV-011',
  });
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('연결 후보 찾기 (TR-1)', () => {
  it('유형 없이 찾으면 같은 프로젝트의 살아 있는 항목만, 절(section)은 빼고 보인다', async () => {
    expect((await labels('')).sort()).toEqual(
      [
        '공고 저장',
        '회원 보관',
        '공고 상세',
        '공고 저장 버튼',
        '저장 선택',
      ].sort(),
    );
  });

  it('유형으로 거르고, 이름이나 코드의 일부(대소문자 무시)로 찾는다', async () => {
    expect(await labels('?kind=screen_element')).toEqual(['공고 저장 버튼']);
    expect(await labels('?kind=description_pin')).toEqual(['저장 선택']);
    expect((await labels('?q=저장')).sort()).toEqual(
      ['공고 저장', '공고 저장 버튼', '저장 선택'].sort(),
    );
    expect(await labels('?q=req-sv')).toEqual(['회원 보관']);
    expect(await labels('?kind=requirement&q=fr-0')).toEqual(['공고 저장']);
  });

  it('후보에는 문서 종류 · 항목 키 · 코드가 함께 온다', async () => {
    const res = await call(mine, mine.member, '?kind=screen');
    expect(((await res.json()) as LinkTargetList).items).toEqual([
      expect.objectContaining({
        documentId: mine.documents.get('screens'),
        documentKind: 'screens',
        kind: 'screen',
        label: '공고 상세',
        code: 'SCR-012',
        deleted: false,
      }),
    ]);
  });

  it('다른 팀의 항목은 같은 프로젝트 키 · 코드여도 보이지 않는다(테넌트 범위)', async () => {
    expect(await labels('?q=REQ-SV-011')).toEqual(['회원 보관']);
    expect(await labels('?q=REQ-SV-011', other)).toEqual(['남의 팀 저장 정책']);
  });

  it('팀원이 아니면 404, 모르는 유형은 400', async () => {
    const res = await call(other, mine.member);
    expect(res.status).toBe(404);
    expect((await call(mine, mine.member, '?kind=dev_document')).status).toBe(
      400,
    );
  });
});

describe('연결 대상 확인 (TR-5)', () => {
  it('지운 항목도 마지막 이름 · 코드와 deleted로 돌려주고, 다른 팀 항목은 빠진다', async () => {
    const policy = mine.documents.get('policy') ?? '';
    const gone = await anchor(mine, {
      type: 'policy',
      kind: 'policy_row',
      label: '옛 정책',
      code: 'P-9',
      deleted: true,
    });
    const foreign = await anchor(other, {
      type: 'policy',
      kind: 'policy_row',
      label: '남의 정책',
    });
    const res = await call(mine, mine.member, '/lookup', {
      items: [
        { documentId: policy, itemKey: gone },
        { documentId: other.documents.get('policy'), itemKey: foreign },
      ],
    });
    expect(res.status).toBe(200);
    expect(((await res.json()) as LinkTargetList).items).toEqual([
      {
        documentId: policy,
        documentKind: 'policy',
        itemKey: gone,
        kind: 'policy_row',
        label: '옛 정책',
        code: 'P-9',
        deleted: true,
      },
    ]);
  });
});
