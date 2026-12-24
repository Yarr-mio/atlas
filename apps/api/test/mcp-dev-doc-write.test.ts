import {
  type DevDocHistory,
  DevDocCategory,
  DevDocKind,
  ErrorCode,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  restRequest,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const OK = 200;
const CREATED = 201;
const OTHER_PROJECT_KEY = 'WEB';

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let rwToken: string;
let roToken: string;
let scopedToken: string;

const call = <T = unknown>(
  token: string,
  name: string,
  args: Record<string, unknown> = {},
) => callMcpTool<T>(auth, token, name, args);

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'W14-04 Team');
  member = await createMember(ctx, team, 'member');
  const [full, ro, scoped] = await Promise.all([
    createPat(auth, team, member.cookie, {
      name: 'W14-04 Writer',
      scopes: ['read', 'write'],
    }),
    createPat(auth, team, member.cookie, { name: 'RO', scopes: ['read'] }),
    createPat(auth, team, member.cookie, {
      name: 'ATLAS Only',
      scopes: ['read', 'write'],
      projectIds: [team.projectDirectId],
    }),
  ]);
  rwToken = full.token;
  roToken = ro.token;
  scopedToken = scoped.token;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('W14-04 개발·공통 문서 쓰기 · 역연산 되돌리기 통합 테스트', () => {
  it('스코프 부족 및 허용되지 않은 프로젝트 쓰기를 차단한다', async () => {
    const noScope = await call<{ code: string }>(roToken, 'create_dev_doc', {
      projectKey: 'ATLAS',
      title: '권한 없음',
      common: true,
    });
    expect(noScope.isError).toBe(true);
    expect(noScope.body.code).toBe('agent.scope_insufficient');

    const forbidden = await call<{ code: string }>(
      scopedToken,
      'upsert_schema',
      { projectKey: OTHER_PROJECT_KEY, name: 'BlockedSchema' },
    );
    expect(forbidden.isError).toBe(true);
    expect(forbidden.body.code).toBe('agent.project_forbidden');
  });

  it('브랜치/공통 문서 생성 · H2 편집 · 충돌 감지 · 이력 via · MCP 되돌리기가 동작한다', async () => {
    const created = await call<{
      devDoc: { id: string };
      documentId: string;
      changeId: string;
      rev: string;
    }>(rwToken, 'create_dev_doc', {
      projectKey: 'ATLAS',
      title: 'MCP 설계서',
      branchName: 'feat/w14-04',
      category: DevDocCategory.enum.design,
      markdown: '## 개요\n초기 내용입니다.\n\n## 상세\n초기 상세입니다.\n',
    });
    expect(created.isError).toBe(false);
    const devDocId = created.body.devDoc.id;

    const edited = await call<{ changeId: string; rev: string }>(
      rwToken,
      'edit_dev_doc',
      {
        projectKey: 'ATLAS',
        devDocId,
        op: 'replace_section',
        baseRev: created.body.rev,
        sectionTitle: '개요',
        content: '에이전트가 수정한 개요입니다.',
      },
    );
    expect(edited.isError).toBe(false);
    expect(edited.body.changeId).toBeTruthy();

    const stale = await call<{ code: string }>(rwToken, 'edit_dev_doc', {
      projectKey: 'ATLAS',
      devDocId,
      op: 'replace_section',
      baseRev: created.body.rev,
      sectionTitle: '개요',
      content: '오래된 rev 덮어쓰기',
    });
    expect(stale.isError).toBe(true);
    expect(stale.body.code).toBe(ErrorCode.DocumentRevConflict);

    const historyRes = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/ATLAS/dev-docs/${devDocId}/history`,
      member.cookie,
    );
    expect(historyRes.status).toBe(OK);
    const history = (await historyRes.json()) as DevDocHistory;
    const latest = history.items.find((i) => i.id === edited.body.changeId);
    expect(latest?.revertible).toBe(true);
    expect(latest?.actors[0]?.via).toBe('W14-04 Writer');

    const reverted = await call<{ changeId: string; revertedAt: string }>(
      rwToken,
      'revert_change',
      { projectKey: 'ATLAS', changeId: edited.body.changeId },
    );
    expect(reverted.isError).toBe(false);

    const afterRead = await call<{ content: string }>(rwToken, 'read_dev_doc', {
      projectKey: 'ATLAS',
      devDocId,
    });
    expect(afterRead.body.content).toContain('초기 내용입니다.');

    const twice = await call<{ code: string }>(rwToken, 'revert_change', {
      projectKey: 'ATLAS',
      changeId: edited.body.changeId,
    });
    expect(twice.isError).toBe(true);
    expect(twice.body.code).toBe(ErrorCode.DocumentAlreadyReverted);

    const common = await call<{ devDoc: { id: string } }>(
      rwToken,
      'create_dev_doc',
      {
        projectKey: 'ATLAS',
        title: '공통 가이드',
        common: true,
        markdown: '## 규칙\n항상 검증한다.\n',
      },
    );
    expect(common.isError).toBe(false);
  });

  it('upsert_endpoint · upsert_schema 작성 후 REST D02 되돌리기 엔드포인트로 복구한다', async () => {
    const schemaRes = await call<{ mode: string; schemaId: string }>(
      rwToken,
      'upsert_schema',
      {
        projectKey: 'ATLAS',
        name: 'HealthResponse',
        description: '상태 응답',
        fields: [{ name: 'ok', dataType: 'boolean' }],
      },
    );
    expect(schemaRes.isError, JSON.stringify(schemaRes.body)).toBe(false);
    expect(schemaRes.body.mode).toBe('created');

    const epRes = await call<{
      mode: string;
      endpointId: string;
      changeId: string;
    }>(rwToken, 'upsert_endpoint', {
      projectKey: 'ATLAS',
      method: 'get',
      path: '/api/health',
      summary: '헬스 체크',
      tags: ['system'],
      responses: [{ status: 200, schema: schemaRes.body.schemaId }],
    });
    expect(epRes.isError).toBe(false);
    expect(epRes.body.mode).toBe('created');

    const epUpdate = await call<{ mode: string; changeId: string }>(
      rwToken,
      'upsert_endpoint',
      {
        projectKey: 'ATLAS',
        method: 'get',
        path: '/api/health',
        summary: '헬스 체크 v2',
      },
    );
    expect(epUpdate.body.mode).toBe('updated');

    const apiSpec = await call<{ content: string }>(roToken, 'get_api_spec', {
      projectKey: 'ATLAS',
    });
    expect(apiSpec.body.content).toContain('헬스 체크 v2');
    expect(apiSpec.body.content).toContain('HealthResponse');

    const treeRes = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/ATLAS/dev-docs/tree`,
      member.cookie,
    );
    const tree = (await treeRes.json()) as {
      common: { id: string; kind: string }[];
    };
    const apiDoc = tree.common.find((c) => c.kind === DevDocKind.enum.api_spec);
    expect(apiDoc).toBeDefined();

    const revertRest = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/ATLAS/dev-docs/${apiDoc!.id}/history/${epUpdate.body.changeId}/revert`,
      member.cookie,
      { method: 'POST' },
    );
    expect([OK, CREATED]).toContain(revertRest.status);

    const apiAfter = await call<{ content: string }>(roToken, 'get_api_spec', {
      projectKey: 'ATLAS',
    });
    expect(apiAfter.body.content).toContain('헬스 체크');
    expect(apiAfter.body.content).not.toContain('헬스 체크 v2');
  });
});
