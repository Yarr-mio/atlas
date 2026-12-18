import type { AnchorKind, PlanningKind } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { SessionService } from '@/modules/auth/session.service.ts';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { type AuthApp, cookieHeader } from './auth-app.ts';
import type { TestDatabase } from './test-database.ts';

const KEY = 'LINK';
const HASH = 'hash';

/** 팀 하나: 프로젝트 LINK와 PRD · 정책 · 화면 설계 문서, 팀원 쿠키 */
export interface LinkTeam {
  ws: string;
  workspaceId: string;
  projectId: string;
  member: string;
  documents: Map<PlanningKind, string>;
}

export interface AnchorSeed {
  type: PlanningKind;
  kind: AnchorKind;
  label: string;
  code?: string;
  deleted?: boolean;
}

/** 연결 대상 API 테스트용 팀 · anchor · link 만들기와 API 부르기 */
export function linkTargetFixture(testDb: TestDatabase, auth: AuthApp) {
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

  async function projectIn(workspaceId: string, key: string) {
    const tenant = testDb.db.tenant(workspaceId);
    const project = await tenant.project.create({
      data: { workspaceId, key, name: '연결' },
    });
    const documents = new Map<PlanningKind, string>();
    for (const type of ['prd', 'policy', 'screens'] as const) {
      const document = await tenant.document.create({
        data: { workspaceId, projectId: project.id, type },
      });
      documents.set(type, document.id);
    }
    return { projectId: project.id, documents };
  }

  async function team(): Promise<LinkTeam> {
    const ws = `team-${randomUUID().slice(0, 8)}`;
    const workspace = await testDb.db.global.workspace.create({
      data: { slug: ws, name: '팀' },
    });
    return {
      ws,
      workspaceId: workspace.id,
      member: await signedIn(workspace.id),
      ...(await projectIn(workspace.id, KEY)),
    };
  }

  /** 같은 팀 · 같은 팀원의 다른 프로젝트(key) */
  async function sibling(owner: LinkTeam, key: string): Promise<LinkTeam> {
    return { ...owner, ...(await projectIn(owner.workspaceId, key)) };
  }

  /** anchor 하나. id(link용)와 항목 키 */
  function anchorRow(
    owner: LinkTeam,
    { type, kind, label, code, deleted = false }: AnchorSeed,
  ): Promise<{ id: string; itemKey: string }> {
    return testDb.db.tenant(owner.workspaceId).anchor.create({
      data: {
        workspaceId: owner.workspaceId,
        documentId: owner.documents.get(type) ?? '',
        itemKey: randomUUID(),
        kind,
        label,
        code: code ?? null,
        contentHash: HASH,
        deleted,
      },
      select: { id: true, itemKey: true },
    });
  }

  async function anchor(owner: LinkTeam, seed: AnchorSeed): Promise<string> {
    return (await anchorRow(owner, seed)).itemKey;
  }

  /** 투영된 추적 연결(출발 anchor → 대상 anchor) */
  async function traceLink(
    owner: LinkTeam,
    sourceAnchorId: string,
    targetAnchorId: string,
  ): Promise<void> {
    await testDb.db.tenant(owner.workspaceId).link.create({
      data: {
        workspaceId: owner.workspaceId,
        sourceAnchorId,
        targetAnchorId,
        kind: 'trace',
        origin: 'document',
        linkKey: randomUUID(),
      },
    });
  }

  /** link-targets API. body가 있으면 POST */
  function call(
    owner: LinkTeam,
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

  return { team, sibling, anchor, anchorRow, traceLink, call };
}
