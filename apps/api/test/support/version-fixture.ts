import { addPrdRow, ensureSchemaVersion } from '@polaris/doc-model';
import type { PlanningApprover, VersionStatus } from '@polaris/schema';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import * as Y from 'yjs';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import type { StoreTarget } from '@/modules/document/collab-context.ts';
import { DocumentSeedService } from '@/modules/document/document-seed.service.ts';
import { DocumentStoreService } from '@/modules/document/document-store.service.ts';
import {
  VERSION_JUDGE,
  type VersionJudge,
} from '@/modules/version/version-judge.ts';
import { type AuthApp, cookieHeader, startAuthApp } from './auth-app.ts';
import { jsonRequest } from './json-request.ts';
import { startTestDatabase, type TestDatabase } from './test-database.ts';

const KEY = 'VER';
const SERVER = 'server';
const CREATED = 201;
const OK = 200;
const NO_CONTENT = 204;
export const USER_NAME = '민석';

export interface VersionTeam {
  ws: string;
  cookie: string;
  userId: string;
  target: StoreTarget;
  doc: Y.Doc;
}

export interface Problem {
  code: string;
  detail: string;
}

export type TeamRole = 'owner' | 'admin' | 'member';

export interface VersionCall {
  body?: unknown;
  method?: string;
  /** 다른 팀의 문서를 부를 때 그 문서의 팀 */
  documentOf?: VersionTeam;
}

/** 기획 문서 버전 통합 테스트: 팀마다 PRD 문서 하나, 저장 · 태그 · 버전 API 호출 */
export class VersionFixture {
  readonly testDb: TestDatabase;
  readonly auth: AuthApp;
  private readonly store: DocumentStoreService;

  private constructor(testDb: TestDatabase, auth: AuthApp) {
    this.testDb = testDb;
    this.auth = auth;
    this.store = auth.app.get(DocumentStoreService);
  }

  static async start(judge: VersionJudge): Promise<VersionFixture> {
    const testDb = await startTestDatabase();
    const auth = await startAuthApp(testDb.databaseUrl, {
      overrides: [{ provide: VERSION_JUDGE, useValue: judge }],
    });
    return new VersionFixture(testDb, auth);
  }

  async stop(): Promise<void> {
    await this.auth.app.close();
    await this.testDb.stop();
  }

  /** 팀 · 프로젝트 · member 한 명 · 아직 저장하지 않은 PRD 문서 */
  async team(): Promise<VersionTeam> {
    const ws = `team-${randomUUID().slice(0, 8)}`;
    const db = this.testDb.db;
    const { id: workspaceId } = await db.global.workspace.create({
      data: { slug: ws, name: '팀' },
    });
    const tenant = db.tenant(workspaceId);
    const { id: projectId } = await tenant.project.create({
      data: { workspaceId, key: KEY, name: '버전' },
    });
    const user = await db.global.user.create({
      data: { email: `${randomUUID()}@example.com`, name: USER_NAME },
    });
    await tenant.workspaceMember.create({
      data: { workspaceId, userId: user.id, role: 'member' },
    });
    const token = await this.auth.app.get(SessionService).create(user.id, null);
    const document = await tenant.document.create({
      data: { workspaceId, projectId, type: 'prd' },
    });
    const target: StoreTarget = {
      workspaceId,
      projectId,
      documentId: document.id,
      documentType: 'prd',
    };
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    await this.auth.app.get(DocumentSeedService).seed(target, doc, SERVER);
    const cookie = cookieHeader({ [AuthCookie.Session]: token });
    return { ws, cookie, userId: user.id, target, doc };
  }

  /** owner의 팀에 사람을 한 명 더한다. 같은 문서를 다른 세션으로 부른다 */
  async member(
    owner: VersionTeam,
    name: string,
    role: TeamRole = 'member',
  ): Promise<VersionTeam> {
    const db = this.testDb.db;
    const user = await db.global.user.create({
      data: { email: `${randomUUID()}@example.com`, name },
    });
    await db.tenant(owner.target.workspaceId).workspaceMember.create({
      data: { workspaceId: owner.target.workspaceId, userId: user.id, role },
    });
    const token = await this.auth.app.get(SessionService).create(user.id, null);
    const cookie = cookieHeader({ [AuthCookie.Session]: token });
    return { ...owner, cookie, userId: user.id };
  }

  /** 프로젝트 기획 문서 승인자 API(F08). userId가 있으면 그 사람 하나 */
  approvers(caller: VersionTeam, userId?: string, method?: string) {
    const path = userId === undefined ? '' : `/${userId}`;
    return jsonRequest(
      `${this.auth.baseUrl}/workspaces/${caller.ws}/projects/${KEY}/planning-approvers${path}`,
      caller.cookie,
      { method },
    );
  }

  async approverList(caller: VersionTeam): Promise<PlanningApprover[]> {
    const res = await this.approvers(caller);
    expect(res.status).toBe(OK);
    return ((await res.json()) as { items: PlanningApprover[] }).items;
  }

  async addApprover(caller: VersionTeam, approver: VersionTeam): Promise<void> {
    const res = await this.approvers(caller, approver.userId, 'PUT');
    expect(res.status).toBe(NO_CONTENT);
  }

  async save(owner: VersionTeam): Promise<void> {
    await expect(this.store.store(owner.target, owner.doc)).resolves.toEqual({
      ok: true,
    });
  }

  /** 문서 내용을 바꿔 저장한다 */
  async edit(owner: VersionTeam): Promise<void> {
    addPrdRow(owner.doc, 'functional', SERVER);
    await this.save(owner);
  }

  /** caller의 팀 주소로 문서(documentOf, 기본은 caller의 문서) 아래 path를 부른다 */
  call(
    caller: VersionTeam,
    path: string,
    { body, method, documentOf = caller }: VersionCall = {},
  ): Promise<Response> {
    return jsonRequest(
      `${this.auth.baseUrl}/workspaces/${caller.ws}/projects/${KEY}/documents/${documentOf.target.documentId}/${path}`,
      caller.cookie,
      { body, method: method ?? (body === undefined ? 'GET' : 'POST') },
    );
  }

  async status(owner: VersionTeam): Promise<VersionStatus> {
    const res = await this.call(owner, 'version-status');
    expect(res.status).toBe(OK);
    return (await res.json()) as VersionStatus;
  }

  async tag(owner: VersionTeam, body: unknown): Promise<VersionStatus> {
    const res = await this.call(owner, 'versions', { body });
    expect(res.status).toBe(CREATED);
    return (await res.json()) as VersionStatus;
  }
}

export async function rejected(
  res: Response,
  status: number,
): Promise<Problem> {
  expect(res.status).toBe(status);
  return (await res.json()) as Problem;
}
