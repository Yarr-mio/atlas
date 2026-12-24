import { DocShare } from '@polaris/doc-model';
import { ErrorCode, PlanningWritePolicy } from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { type AuthApp, startAuthApp } from './support/auth-app.ts';
import {
  createMember,
  createPat,
  createTeam,
  mcpCall,
  parseMcpJson,
  type TeamFixture,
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
const MISSING_UUID = '00000000-0000-4000-8000-000000000099';
const FRAME_RECT = { x: 0, y: 0, width: 640, height: 480 };
const FRAME_B_RECT = { x: 700, y: 0, width: 640, height: 480 };
const BOX_RECT = { x: 10, y: 10, width: 120, height: 40 };
const LINE_RECT = { x: 0, y: 0, width: 100, height: 50 };
const WIDE_BTN = 240;
const DOUBLE_LINE_W = 200;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let rwToken: string;
let seed: PlanningTestSeed;

const call = <T = unknown>(name: string, args: Record<string, unknown> = {}) =>
  callMcpTool<T>(auth, rwToken, name, args);
const editCanvas = <T = unknown>(intent: string, ops: unknown[]) =>
  call<T>('edit_screen_canvas', {
    projectKey: PROJECT_KEY,
    documentId: seed.screensDocId,
    intent,
    ops,
  });
const readDoc = () =>
  call<{ content: string }>('read_document', {
    projectKey: PROJECT_KEY,
    documentId: seed.screensDocId,
  });
const revertChange = <T = unknown>(changeId: string) =>
  call<T>('revert_change', {
    projectKey: PROJECT_KEY,
    documentId: seed.screensDocId,
    changeId,
  });

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'W14-08 Fixes');
  const member = await createMember(ctx, team, 'member');
  rwToken = (
    await createPat(auth, team, member.cookie, {
      name: 'W14-08 Fixes Writer',
      scopes: ['read', 'write'],
    })
  ).token;
  seed = await seedPlanningFixture(testDb, team, member);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

describe('MCP edit_screen_canvas fixes (#26 #28 #29 #34 #36 #38 #40)', () => {
  it('#26 한 요청에서 같은 노드를 두 번 고치거나 자식 수정+부모 삭제해도 되돌리기가 성공한다', async () => {
    const created = await editCanvas<{ applied: { createdIds: string[] } }>(
      '프레임 2개와 버튼 생성',
      [
        {
          op: 'add_node',
          ref: 'a',
          type: 'frame',
          rect: FRAME_RECT,
          name: 'A',
        },
        {
          op: 'add_node',
          ref: 'b',
          type: 'frame',
          rect: FRAME_B_RECT,
          name: 'B',
        },
        {
          op: 'add_node',
          type: 'rectangle',
          parentRef: 'a',
          rect: BOX_RECT,
          name: 'CTA',
        },
      ],
    );
    expect(created.isError, JSON.stringify(created.body)).toBe(false);
    const [frameA, frameB, btnId] = created.body.applied.createdIds as [
      string,
      string,
      string,
    ];
    const twice = await editCanvas<{ applied: { changeId: string } }>(
      '버튼 너비 수정 후 B로 이동',
      [
        { op: 'update_node', nodeId: btnId, rect: { width: WIDE_BTN } },
        { op: 'move_node', nodeId: btnId, parent: frameB },
      ],
    );
    expect(twice.isError, JSON.stringify(twice.body)).toBe(false);
    expect((await revertChange(twice.body.applied.changeId)).isError).toBe(
      false,
    );

    const editThenDel = await editCanvas<{ applied: { changeId: string } }>(
      '버튼 이름 변경 후 부모 삭제',
      [
        { op: 'update_node', nodeId: btnId, patch: { name: '임시' } },
        { op: 'delete_nodes', nodeIds: [frameA] },
      ],
    );
    expect(editThenDel.isError, JSON.stringify(editThenDel.body)).toBe(false);
    expect(
      (await revertChange(editThenDel.body.applied.changeId)).isError,
    ).toBe(false);

    const doc = await readDoc();
    expect(doc.body.content).toContain(
      `nodeId: ${btnId} (rectangle) parent=${frameA}`,
    );
    expect(doc.body.content).toContain('name="CTA"');
  });

  it('#29 프레임에 나중에 자식이 생겼으면 프레임 추가 되돌리기는 revert_conflict로 거부한다', async () => {
    const madeFrame = await editCanvas<{
      applied: { changeId: string; createdIds: string[] };
    }>('새 프레임 생성', [
      { op: 'add_node', type: 'frame', rect: FRAME_RECT, name: '부모프레임' },
    ]);
    const frameId = madeFrame.body.applied.createdIds[0]!;
    const madeChild = await editCanvas('자식 추가', [
      {
        op: 'add_node',
        type: 'text',
        parent: frameId,
        rect: BOX_RECT,
        text: '안쪽글',
      },
    ]);
    expect(madeChild.isError).toBe(false);

    const revert = await revertChange<{ code: string }>(
      madeFrame.body.applied.changeId,
    );
    expect(revert.isError).toBe(true);
    expect(revert.body.code).toBe(ErrorCode.DocumentRevertConflict);

    const doc = await readDoc();
    expect(doc.body.content).toContain(frameId);
    expect(doc.body.content).toContain('안쪽글');
  });

  it('#34 #36 #38 #40 잘못된 타입 칸 오류 · 선 points 리사이즈 · 누락 ID 삭제 거부', async () => {
    const made = await editCanvas<{ applied: { createdIds: string[] } }>(
      '사각형과 직선 생성',
      [
        { op: 'add_node', type: 'rectangle', rect: BOX_RECT, name: '박스' },
        {
          op: 'add_node',
          type: 'line',
          rect: LINE_RECT,
          points: [
            { x: 0, y: 0 },
            { x: LINE_RECT.width, y: LINE_RECT.height },
          ],
        },
      ],
    );
    const [rectId, lineId] = made.body.applied.createdIds as [string, string];

    const badAddRes = await mcpCall(
      auth,
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'edit_screen_canvas',
          arguments: {
            projectKey: PROJECT_KEY,
            documentId: seed.screensDocId,
            intent: '잘못된 text 칸',
            ops: [
              {
                op: 'add_node',
                type: 'rectangle',
                rect: BOX_RECT,
                text: '금지',
              },
            ],
          },
        },
      },
      { authorization: `Bearer ${rwToken}` },
    );
    const badAddEnv = (await parseMcpJson(badAddRes)) as {
      result?: { isError?: boolean; content?: { text?: string }[] };
    };
    expect(badAddEnv.result?.isError).toBe(true);
    expect(badAddEnv.result?.content?.[0]?.text).toContain('text');

    const badPatch = await editCanvas<{ code?: string }>('사각형에 text 수정', [
      { op: 'update_node', nodeId: rectId, patch: { text: '금지' } },
    ]);
    expect(badPatch.isError).toBe(true);
    expect(badPatch.body.code).toBe(ErrorCode.DocumentValidationFailed);

    const resized = await editCanvas('선 너비 2배', [
      { op: 'update_node', nodeId: lineId, rect: { width: DOUBLE_LINE_W } },
    ]);
    expect(resized.isError, JSON.stringify(resized.body)).toBe(false);
    const saved = await testDb.db
      .tenant(team.id)
      .documentContent.findUniqueOrThrow({
        where: { documentId: seed.screensDocId },
      });
    const ydoc = new Y.Doc();
    Y.applyUpdate(ydoc, saved.state);
    expect(
      ydoc.getMap<Y.Map<unknown>>(DocShare.Items).get(lineId)?.get('points'),
    ).toBe(`0,0 ${DOUBLE_LINE_W},${LINE_RECT.height}`);

    const partialDel = await editCanvas<{ code?: string }>(
      '없는 ID 섞어 삭제',
      [{ op: 'delete_nodes', nodeIds: [rectId, MISSING_UUID] }],
    );
    expect(partialDel.isError).toBe(true);
    expect(partialDel.body.code).toBe(ErrorCode.DocumentValidationFailed);
    expect((await readDoc()).body.content).toContain(rectId);
  });

  it('#28 propose_edits에서 add_node(start:true)와 parentRef 자식은 제안으로만 저장된다', async () => {
    const first = await editCanvas<{ applied: { createdIds: string[] } }>(
      '기존 시작 프레임 생성',
      [
        {
          op: 'add_node',
          type: 'frame',
          rect: FRAME_RECT,
          name: '기존시작',
          start: true,
        },
      ],
    );
    const oldStartId = first.body.applied.createdIds[0]!;
    await testDb.db.tenant(team.id).project.update({
      where: { id: team.projectDirectId },
      data: {
        settings: {
          agentPlanningWritePolicy: PlanningWritePolicy.enum.propose_edits,
        },
      },
    });
    const proposed = await editCanvas<{
      applied: unknown;
      proposal: { id: string } | null;
    }>('새 시작 화면 제안', [
      {
        op: 'add_node',
        ref: 'ns',
        type: 'frame',
        rect: FRAME_RECT,
        name: '새시작',
        start: true,
      },
      {
        op: 'add_node',
        type: 'text',
        parentRef: 'ns',
        rect: BOX_RECT,
        text: '안내',
      },
    ]);
    expect(proposed.isError, JSON.stringify(proposed.body)).toBe(false);
    expect(proposed.body.applied).toBeNull();
    expect(proposed.body.proposal?.id).toBeTruthy();

    const doc = await readDoc();
    expect(doc.body.content).toContain(
      `nodeId: ${oldStartId} (frame) parent=root`,
    );
    expect(doc.body.content).toContain('start');
    expect(doc.body.content).not.toContain('새시작');
  });
});
