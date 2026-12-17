import { randomUUID } from 'node:crypto';
import {
  type AnchorKind,
  PlanningKind,
  type SearchResult,
} from '@polaris/schema';
import { AuthCookie } from '@/modules/auth/auth-cookies.ts';
import { SessionService } from '@/modules/auth/session.service.ts';
import { type AuthApp, cookieHeader, startAuthApp } from './auth-app.ts';
import { startTestDatabase, type TestDatabase } from './test-database.ts';

const PLACEHOLDER_HASH = 'hash';

export interface SeededProject {
  id: string;
  key: string;
  documents: Record<PlanningKind, string>;
}

export interface SeededTeam {
  id: string;
  slug: string;
  cookie: string;
}

export interface AnchorSeed {
  kind: AnchorKind;
  label: string;
  code?: string;
  deleted?: boolean;
}

/** 검색 통합 테스트: 팀 · 프로젝트 · 기획 문서 다섯 개 · anchor를 직접 심는다 */
export class SearchFixture {
  readonly testDb: TestDatabase;
  readonly auth: AuthApp;

  private constructor(testDb: TestDatabase, auth: AuthApp) {
    this.testDb = testDb;
    this.auth = auth;
  }

  static async start(): Promise<SearchFixture> {
    const testDb = await startTestDatabase();
    return new SearchFixture(testDb, await startAuthApp(testDb.databaseUrl));
  }

  async stop(): Promise<void> {
    await this.auth.app.close();
    await this.testDb.stop();
  }

  async team(name: string): Promise<SeededTeam> {
    const slug = `team-${randomUUID().slice(0, 8)}`;
    const workspace = await this.testDb.db.global.workspace.create({
      data: { slug, name },
    });
    const user = await this.testDb.db.global.user.create({
      data: { email: `${randomUUID()}@example.com`, name: '민석' },
    });
    await this.testDb.db.tenant(workspace.id).workspaceMember.create({
      data: { workspaceId: workspace.id, userId: user.id, role: 'member' },
    });
    const token = await this.auth.app.get(SessionService).create(user.id, null);
    return {
      id: workspace.id,
      slug,
      cookie: cookieHeader({ [AuthCookie.Session]: token }),
    };
  }

  async project(team: SeededTeam, key: string): Promise<SeededProject> {
    const tenant = this.testDb.db.tenant(team.id);
    const project = await tenant.project.create({
      data: { workspaceId: team.id, key, name: `${key} 프로젝트` },
    });
    const rows = await tenant.document.createManyAndReturn({
      data: PlanningKind.options.map((type) => ({
        workspaceId: team.id,
        projectId: project.id,
        type,
      })),
    });
    const documents = Object.fromEntries(
      rows.map((row) => [row.type, row.id]),
    ) as Record<PlanningKind, string>;
    return { id: project.id, key, documents };
  }

  async anchors(
    team: SeededTeam,
    documentId: string,
    seeds: readonly AnchorSeed[],
  ): Promise<string[]> {
    const rows = await this.testDb.db
      .tenant(team.id)
      .anchor.createManyAndReturn({
        data: seeds.map((seed) => ({
          workspaceId: team.id,
          documentId,
          itemKey: randomUUID(),
          kind: seed.kind,
          label: seed.label,
          code: seed.code ?? null,
          deleted: seed.deleted ?? false,
          contentHash: PLACEHOLDER_HASH,
        })),
      });
    return rows.map((row) => row.itemKey);
  }

  search(
    team: SeededTeam,
    params: Record<string, string>,
    cookie = team.cookie,
  ): Promise<Response> {
    const query = new URLSearchParams(params).toString();
    return fetch(
      `${this.auth.baseUrl}/workspaces/${team.slug}/search?${query}`,
      {
        headers: { cookie },
      },
    );
  }

  async result(
    team: SeededTeam,
    params: Record<string, string>,
  ): Promise<SearchResult> {
    const res = await this.search(team, params);
    if (res.status !== 200) {
      throw new Error(`검색 ${res.status}: ${await res.text()}`);
    }
    return (await res.json()) as SearchResult;
  }
}
