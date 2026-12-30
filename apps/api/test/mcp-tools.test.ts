import {
  CommentTargetType,
  ErrorCode,
  PostableStatusKind,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  mcpCall,
  parseMcpJson,
  type TeamFixture,
  type UserFixture,
} from './support/mcp-fixture.ts';
import { EXPECTED_MCP_TOOLS } from './support/mcp-tool-names.ts';
import {
  callMcpTool,
  type SeededMcpToolsData,
  seedMcpToolsData,
} from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const OK = 200;
const OTHER_PROJECT_KEY = 'WEB';
const ISSUE_COMMENT_TEXT = 'MCP 이슈 댓글 테스트';

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let seeded: SeededMcpToolsData;
let rwToken: string;
let rwGrantId: string;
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
  team = await createTeam(ctx, 'W14-03 Team');
  member = await createMember(ctx, team, 'member');
  seeded = await seedMcpToolsData(testDb, team, member);
  const [full, ro, scoped] = await Promise.all([
    createPat(auth, team, member.cookie, {
      name: 'Full',
      scopes: ['read', 'comment', 'issue:write'],
    }),
    createPat(auth, team, member.cookie, { name: 'RO', scopes: ['read'] }),
    createPat(auth, team, member.cookie, {
      name: 'ATLAS',
      scopes: ['read'],
      projectIds: [team.projectDirectId],
    }),
  ]);
  rwToken = full.token;
  rwGrantId = full.grant.id;
  roToken = ro.token;
  scopedToken = scoped.token;
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('W14-03 MCP 도구 19종 통합 테스트', () => {
  it('tools/list에 get_context + 신규 18개 도구가 모두 등록된다', async () => {
    const res = await mcpCall(
      auth,
      { jsonrpc: '2.0', id: 1, method: 'tools/list' },
      { authorization: `Bearer ${roToken}` },
    );
    expect(res.status).toBe(OK);
    const json = (await parseMcpJson(res)) as {
      result?: { tools?: { name: string }[] };
    };
    const names = (json.result?.tools ?? []).map((t) => t.name).sort();
    expect(names).toEqual(EXPECTED_MCP_TOOLS);
  });

  it('기획 문서 목록 · ai-md 읽기 · 버전 목록 · diff를 조회한다', async () => {
    const docs = await call<{ items: { id: string }[] }>(
      roToken,
      'list_documents',
      { projectKey: 'ATLAS' },
    );
    expect(docs.body.items.some((d) => d.id === seeded.prdDocId)).toBe(true);
    const read = await call<{ content: string; anchorCount: number }>(
      roToken,
      'read_document',
      { projectKey: 'ATLAS', documentId: seeded.prdDocId },
    );
    expect(read.body.content).toContain(`<!-- anchor: ${seeded.frItemKey} -->`);
    expect(read.body.anchorCount).toBeGreaterThan(0);
    const versions = await call<{ items: { label: string }[] }>(
      roToken,
      'list_versions',
      { projectKey: 'ATLAS', documentId: seeded.prdDocId },
    );
    expect(versions.body.items[0]?.label).toBe('v1.0');
    const diff = await call<{ changes: { itemKey: string }[] }>(
      roToken,
      'get_changes_since_version',
      {
        projectKey: 'ATLAS',
        documentId: seeded.prdDocId,
        fromVersionId: seeded.versionId,
      },
    );
    expect(diff.body.changes.some((c) => c.itemKey === seeded.frItemKey)).toBe(
      true,
    );
  });

  it('개발 문서 목록/읽기 · API 명세 · 검색 · 양방향 링크를 조회한다', async () => {
    const tree = await call<{ branches: { docs: { id: string }[] }[] }>(
      roToken,
      'list_dev_docs',
      { projectKey: 'ATLAS' },
    );
    expect(
      tree.body.branches[0]?.docs.some((d) => d.id === seeded.branchDevDocId),
    ).toBe(true);
    const devDoc = await call<{
      content: string;
      sections: { title: string }[];
    }>(roToken, 'read_dev_doc', {
      projectKey: 'ATLAS',
      devDocId: seeded.branchDevDocId,
    });
    expect(devDoc.body.content).toContain('검색 설계 본문입니다.');
    expect(devDoc.body.sections.map((s) => s.title)).toContain('개요');
    const apiSpec = await call<{ content: string }>(roToken, 'get_api_spec', {
      projectKey: 'ATLAS',
    });
    expect(apiSpec.body.content).toContain('GET /health');
    const search = await call<{ others: { project: { key: string } }[] }>(
      scopedToken,
      'search',
      { q: 'PRD' },
    );
    expect(
      search.body.others.every((h) => h.project.key !== OTHER_PROJECT_KEY),
    ).toBe(true);
    const links = await call<{
      outgoing: { target: { devDocId: string | null } | null }[];
    }>(roToken, 'get_links', {
      projectKey: 'ATLAS',
      anchorId: seeded.frAnchorId,
    });
    expect(links.body.outgoing[0]?.target?.devDocId).toBe(
      seeded.branchDevDocId,
    );
  });

  it('이슈 · 진행/인계 · 댓글 · 작업 맥락과 스코프/프로젝트 차단이 동작한다', async () => {
    const denied = await call<{ code: string }>(roToken, 'create_issue', {
      projectKey: 'ATLAS',
      title: '권한 없음',
    });
    expect(denied.isError).toBe(true);
    expect(denied.body.code).toBe('agent.scope_insufficient');
    const created = await call<{
      number: number;
      key: string;
      version: number;
    }>(rwToken, 'create_issue', {
      projectKey: 'ATLAS',
      title: 'MCP E2E 이슈',
      bodyMd: '본문',
    });
    const { number, key, version } = created.body;
    const updated = await call<{ version: number }>(rwToken, 'update_issue', {
      projectKey: 'ATLAS',
      number,
      version,
      title: 'MCP E2E 이슈 수정',
    });
    expect(updated.body.version).toBe(version + 1);
    const conflict = await call<{
      code: string;
      details?: { current?: { version: number } };
    }>(rwToken, 'update_issue', {
      projectKey: 'ATLAS',
      number,
      version,
      title: '충돌',
    });
    expect(conflict.body.code).toBe(ErrorCode.IssueVersionConflict);
    expect(conflict.body.details?.current?.version).toBe(version + 1);
    const started = await call<{ update: { viaGrantId: string | null } }>(
      rwToken,
      'post_status_update',
      {
        projectKey: 'ATLAS',
        number,
        kind: PostableStatusKind.enum.start,
        summary: '시작',
        branch: 'feat/ATLAS-1',
      },
    );
    expect(started.body.update.viaGrantId).toBe(rwGrantId);
    await call(rwToken, 'post_status_update', {
      projectKey: 'ATLAS',
      number,
      kind: PostableStatusKind.enum.handoff,
      next: '리뷰 진행',
    });
    expect(
      (
        await call<{ items: { key: string }[] }>(roToken, 'list_issues', {
          projectKey: 'ATLAS',
        })
      ).body.items.some((i) => i.key === key),
    ).toBe(true);
    expect(
      (
        await call<{ timeline: unknown[] }>(roToken, 'get_issue', {
          issueKey: key,
        })
      ).body.timeline.length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      (await call(roToken, 'get_team_status', { projectKey: 'ATLAS' })).isError,
    ).toBe(false);
    expect(
      (
        await call<{ lastHandoff: { next: string | null } | null }>(
          roToken,
          'get_work_context',
          { issueKey: key },
        )
      ).body.lastHandoff?.next,
    ).toBe('리뷰 진행');
    await call(rwToken, 'create_comment', {
      projectKey: 'ATLAS',
      targetType: 'issue',
      issueNumber: number,
      body: ISSUE_COMMENT_TEXT,
    });
    expect(
      (
        await call<{ items: { body: string }[] }>(roToken, 'list_comments', {
          projectKey: 'ATLAS',
          targetType: 'issue',
          issueNumber: number,
        })
      ).body.items.some((c) => c.body === ISSUE_COMMENT_TEXT),
    ).toBe(true);
    const docComment = await call<{ id: string }>(rwToken, 'create_comment', {
      projectKey: 'ATLAS',
      targetType: 'document',
      documentId: seeded.prdDocId,
      target: { type: CommentTargetType.Row, itemKey: seeded.frItemKey },
      body: 'PRD 댓글',
    });
    expect(
      (
        await call<{ items: { id: string }[] }>(roToken, 'list_comments', {
          projectKey: 'ATLAS',
          targetType: 'document',
          documentId: seeded.prdDocId,
        })
      ).body.items.some((c) => c.id === docComment.body.id),
    ).toBe(true);
    expect(
      (
        await call<{ code: string }>(scopedToken, 'list_documents', {
          projectKey: OTHER_PROJECT_KEY,
        })
      ).body.code,
    ).toBe('agent.project_forbidden');
  });
});
