import { randomUUID } from 'node:crypto';
import type { SseEvent } from '@polaris/schema';
import { vi } from 'vitest';
import type { WorkspaceRole } from '@/infra/prisma/index.ts';
import { RealtimeBus } from '@/infra/realtime/index.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import {
  purgeDocumentTree,
  restoreDocumentTree,
  trashDocumentTree,
} from '@/modules/document/document-tree.ts';
import type { TrashTarget } from '@/modules/trash/trash-target.ts';
import { TrashTargets } from '@/modules/trash/trash-targets.service.ts';
import { type AuthApp, cookieHeader, startAuthApp } from './auth-app.ts';
import { startTestDatabase, type TestDatabase } from './test-database.ts';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';

const KEY = 'TRASH';
export const TEST_KIND = 'issue';

/**
 * 테스트 전용 대상: 기획 문서 행을 휴지통 틀 시험에 쓴다. 이슈 · 개발 문서는 실제 대상이 등록돼 있어
 * 이 앱에서만 `issue` 종류를 찾으면 이 대상을 돌려준다(실제 이슈 휴지통은 issue.test.ts가 본다)
 */
const testTarget: TrashTarget = {
  kind: TEST_KIND,
  trashAction: 'document.trash',
  restoreAction: 'document.restore',
  moveToTrash: trashDocumentTree,
  restore: restoreDocumentTree,
  purge: purgeDocumentTree,
};

interface Listed {
  items: { id: string; targetId: string; label: string }[];
  canPurge: boolean;
}

/** 휴지통 통합 테스트: 팀 · 프로젝트 · admin · member, 테스트 대상 등록, SSE 기록 */
export class TrashFixture {
  readonly events: SseEvent[] = [];
  workspaceId = '';
  projectId = '';
  admin = '';
  member = '';
  private ws = '';

  readonly testDb: TestDatabase;
  readonly auth: AuthApp;

  private constructor(testDb: TestDatabase, auth: AuthApp) {
    this.testDb = testDb;
    this.auth = auth;
  }

  static async start(): Promise<TrashFixture> {
    const testDb = await startTestDatabase();
    const fixture = new TrashFixture(
      testDb,
      await startAuthApp(testDb.databaseUrl),
    );
    await fixture.seed();
    return fixture;
  }

  async stop(): Promise<void> {
    await this.auth.app.close();
    await this.testDb.stop();
  }

  tenant() {
    return this.testDb.db.tenant(this.workspaceId);
  }

  call(
    path: string,
    cookie: string,
    init: { method?: string; body?: unknown } = {},
  ): Promise<Response> {
    return fetch(
      `${this.auth.baseUrl}/workspaces/${this.ws}/projects/${KEY}/trash${path}`,
      {
        method: init.method ?? 'GET',
        headers: { cookie, 'content-type': 'application/json' },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      },
    );
  }

  move(targetId: string): Promise<Response> {
    return this.call('', this.member, {
      method: 'POST',
      body: { kind: TEST_KIND, targetId },
    });
  }

  async restore(targetId: string): Promise<Response> {
    return this.call(`/${await this.itemOf(targetId)}/restore`, this.member, {
      method: 'POST',
    });
  }

  async purge(targetId: string, cookie = this.admin): Promise<Response> {
    return this.call(`/${await this.itemOf(targetId)}`, cookie, {
      method: 'DELETE',
    });
  }

  async listed(cookie = this.member): Promise<Listed> {
    return (await (await this.call('', cookie)).json()) as Listed;
  }

  async listedTargets(): Promise<string[]> {
    return (await this.listed()).items.map((item) => item.targetId);
  }

  async itemOf(targetId: string): Promise<string> {
    const item = (await this.listed()).items.find(
      (entry) => entry.targetId === targetId,
    );
    if (!item) {
      throw new Error(`휴지통에 ${targetId} 없음`);
    }
    return item.id;
  }

  async createDocument(
    title: string,
    parentId: string | null = null,
  ): Promise<string> {
    const row = await this.tenant().document.create({
      data: {
        workspaceId: this.workspaceId,
        projectId: this.projectId,
        type: 'prd',
        title,
        parentId,
      },
    });
    return row.id;
  }

  documentRow(id: string) {
    return this.tenant().document.findFirst({ where: { id } });
  }

  async auditActions(targetId: string): Promise<string[]> {
    const rows = await this.tenant().auditLog.findMany({
      where: { targetId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((row) => row.action);
  }

  private async seed(): Promise<void> {
    const targets = this.auth.app.get(TrashTargets);
    const registered = targets.find.bind(targets);
    vi.spyOn(targets, 'find').mockImplementation((kind) =>
      kind === TEST_KIND ? testTarget : registered(kind),
    );
    this.ws = `team-${randomUUID().slice(0, 8)}`;
    const workspace = await this.testDb.db.global.workspace.create({
      data: { slug: this.ws, name: 'Polaris 팀' },
    });
    this.workspaceId = workspace.id;
    const project = await this.tenant().project.create({
      data: { workspaceId: this.workspaceId, key: KEY, name: '휴지통' },
    });
    this.projectId = project.id;
    this.admin = await this.signedIn('관리자', 'admin');
    this.member = await this.signedIn('민석', 'member');
    this.auth.app.get(RealtimeBus).subscribe(this.workspaceId, (event) => {
      this.events.push(event);
    });
  }

  private async signedIn(name: string, role: WorkspaceRole): Promise<string> {
    const user = await this.testDb.db.global.user.create({
      data: { email: `${randomUUID()}@example.com`, name },
    });
    await this.tenant().workspaceMember.create({
      data: { workspaceId: this.workspaceId, userId: user.id, role },
    });
    const token = await this.auth.app.get(SessionService).create(user.id, null);
    return cookieHeader({ [AuthCookie.Session]: token });
  }
}
