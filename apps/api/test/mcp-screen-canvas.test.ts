import {
  type DocumentProposalList,
  PlanningWritePolicy,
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
import {
  type PlanningTestSeed,
  seedPlanningFixture,
} from './support/mcp-planning-seed.ts';
import { callMcpTool } from './support/mcp-tools-seed.ts';
import {
  startTestDatabase,
  type TestDatabase,
} from './support/test-database.ts';

const CONTAINER_TIMEOUT_MS = 120_000;
const PROJECT_KEY = 'ATLAS';
const OK = 200;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let member: UserFixture;
let rwToken: string;
let seed: PlanningTestSeed;

const call = <T = unknown>(
  token: string,
  name: string,
  args: Record<string, unknown> = {},
) => callMcpTool<T>(auth, token, name, args);

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'W14-08 Team');
  member = await createMember(ctx, team, 'member');
  const rw = await createPat(auth, team, member.cookie, {
    name: 'W14-08 Writer',
    scopes: ['read', 'write'],
  });
  rwToken = rw.token;
  seed = await seedPlanningFixture(testDb, team, member);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('MCP edit_screen_canvas (W14-08)', () => {
  it('ref/parentRef/forward clickTargetRef로 화면 2장과 전환 링크를 한 번에 만들고 read_document에 요약한다', async () => {
    const res = await call<{
      applied: { changeId: string; createdIds: string[]; rev: string } | null;
      proposal: unknown;
    }>(rwToken, 'edit_screen_canvas', {
      projectKey: PROJECT_KEY,
      documentId: seed.screensDocId,
      intent: '로그인/홈 화면 와이어프레임 생성',
      ops: [
        {
          op: 'add_node',
          ref: 'loginFrame',
          type: 'frame',
          rect: { x: 0, y: 0, width: 1280, height: 800 },
          name: '로그인 화면',
          screenId: 'S01',
          screenPath: '/login',
          start: true,
          design: { fill: '#FFFFFF' },
        },
        {
          op: 'add_node',
          ref: 'loginBtn',
          type: 'rectangle',
          parentRef: 'loginFrame',
          rect: { x: 40, y: 120, width: 200, height: 44 },
          name: '시작하기 버튼',
          design: { fill: '#2563EB', cornerRadius: 8 },
          clickAction: 'navigate',
          clickTargetRef: 'homeFrame',
        },
        {
          op: 'add_node',
          ref: 'homeFrame',
          type: 'frame',
          rect: { x: 1400, y: 0, width: 1280, height: 800 },
          name: '홈 화면',
          screenId: 'S02',
          screenPath: '/home',
        },
      ],
    });
    expect(res.isError, JSON.stringify(res.body)).toBe(false);
    expect(res.body.proposal).toBeNull();
    expect(res.body.applied?.createdIds).toHaveLength(3);

    const [loginId, btnId, homeId] = res.body.applied!.createdIds;
    const readRes = await call<{ content: string; rev: string }>(
      rwToken,
      'read_document',
      { projectKey: PROJECT_KEY, documentId: seed.screensDocId },
    );
    expect(readRes.isError).toBe(false);
    expect(readRes.body.content).toContain('## 구조 요약');
    expect(readRes.body.content).toContain(
      `nodeId: ${loginId} (frame) parent=root rect=(0,0,1280,800) name="로그인 화면" screenId=S01 start`,
    );
    expect(readRes.body.content).toContain(
      `nodeId: ${btnId} (rectangle) parent=${loginId} rect=(40,120,200,44) name="시작하기 버튼" click=navigate:${homeId}`,
    );

    const revert = await call<{ changeId: string }>(rwToken, 'revert_change', {
      projectKey: PROJECT_KEY,
      documentId: seed.screensDocId,
      changeId: res.body.applied!.changeId,
    });
    expect(revert.isError).toBe(false);

    const afterRevert = await call<{ content: string }>(
      rwToken,
      'read_document',
      { projectKey: PROJECT_KEY, documentId: seed.screensDocId },
    );
    expect(afterRevert.body.content).not.toContain(loginId!);
  });

  it('update_node · delete_nodes가 propose_edits에서 제안 분리되고, 직접 반영 후 revert_change로 복구된다', async () => {
    const createRes = await call<{
      applied: { createdIds: string[]; changeId: string } | null;
    }>(rwToken, 'edit_screen_canvas', {
      projectKey: PROJECT_KEY,
      documentId: seed.screensDocId,
      intent: '카드 프레임과 텍스트 생성',
      ops: [
        {
          op: 'add_node',
          ref: 'card',
          type: 'frame',
          rect: { x: 0, y: 900, width: 400, height: 240 },
          name: '카드',
        },
        {
          op: 'add_node',
          type: 'text',
          parentRef: 'card',
          rect: { x: 16, y: 16, width: 200, height: 28 },
          text: '초기 제목',
        },
      ],
    });
    expect(createRes.isError, JSON.stringify(createRes.body)).toBe(false);
    const [cardId, textId] = createRes.body.applied!.createdIds;

    const descRes = await call<{
      applied: { createdIds: string[] } | null;
    }>(rwToken, 'edit_screen_specs', {
      projectKey: PROJECT_KEY,
      documentId: seed.screensDocId,
      intent: '카드 디스크립션 연결',
      ops: [
        {
          op: 'add_description',
          targetNodeId: cardId!,
          title: '카드 설명',
          body: '설명 본문',
        },
      ],
    });
    expect(descRes.isError).toBe(false);

    const updateRes = await call<{
      applied: { changeId: string } | null;
    }>(rwToken, 'edit_screen_canvas', {
      projectKey: PROJECT_KEY,
      documentId: seed.screensDocId,
      intent: '텍스트 수정',
      ops: [
        {
          op: 'update_node',
          nodeId: textId!,
          rect: { x: 24 },
          patch: { text: '수정된 제목', fontSize: 16 },
        },
      ],
    });
    expect(updateRes.isError).toBe(false);

    const deleteRes = await call<{
      applied: { changeId: string } | null;
    }>(rwToken, 'edit_screen_canvas', {
      projectKey: PROJECT_KEY,
      documentId: seed.screensDocId,
      intent: '카드와 하위 노드 삭제',
      ops: [{ op: 'delete_nodes', nodeIds: [cardId!] }],
    });
    expect(deleteRes.isError).toBe(false);

    const gone = await call<{ content: string }>(rwToken, 'read_document', {
      projectKey: PROJECT_KEY,
      documentId: seed.screensDocId,
    });
    expect(gone.body.content).not.toContain(cardId!);
    expect(gone.body.content).not.toContain(textId!);

    const undoDelete = await call<{ changeId: string }>(
      rwToken,
      'revert_change',
      {
        projectKey: PROJECT_KEY,
        documentId: seed.screensDocId,
        changeId: deleteRes.body.applied!.changeId,
      },
    );
    expect(undoDelete.isError).toBe(false);

    const restored = await call<{ content: string }>(rwToken, 'read_document', {
      projectKey: PROJECT_KEY,
      documentId: seed.screensDocId,
    });
    expect(restored.body.content).toContain(cardId!);
    expect(restored.body.content).toContain('수정된 제목');
    expect(restored.body.content).toContain('카드 설명');

    const tenant = testDb.db.tenant(team.id);
    await tenant.project.update({
      where: { id: team.projectDirectId },
      data: {
        settings: {
          agentPlanningWritePolicy: PlanningWritePolicy.enum.propose_edits,
        },
      },
    });

    const mixedRes = await call<{
      applied: { createdIds: string[] } | null;
      proposal: { id: string } | null;
    }>(rwToken, 'edit_screen_canvas', {
      projectKey: PROJECT_KEY,
      documentId: seed.screensDocId,
      intent: '추가 + 수정 혼합 요청',
      ops: [
        {
          op: 'add_node',
          type: 'rectangle',
          parent: cardId!,
          rect: { x: 10, y: 60, width: 100, height: 40 },
          name: '새 박스',
        },
        {
          op: 'update_node',
          nodeId: textId!,
          patch: { text: '제안된 제목' },
        },
      ],
    });
    expect(mixedRes.isError).toBe(false);
    expect(mixedRes.body.applied?.createdIds).toHaveLength(1);
    expect(mixedRes.body.proposal?.id).toBeTruthy();

    const listRes = await restRequest(
      auth,
      `/workspaces/${team.slug}/projects/${PROJECT_KEY}/documents/${seed.screensDocId}/proposals`,
      member.cookie,
    );
    expect(listRes.status).toBe(OK);
    const listBody = (await listRes.json()) as DocumentProposalList;
    expect(
      listBody.items.some((p) => p.id === mixedRes.body.proposal!.id),
    ).toBe(true);
  });
});
