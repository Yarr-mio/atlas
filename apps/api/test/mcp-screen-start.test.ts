import { DocShare } from '@polaris/doc-model';
import {
  type DocumentProposalItem,
  type DocumentProposalList,
  ErrorCode,
  type PlanningAgentEditResult,
  PlanningWritePolicy,
} from '@polaris/schema';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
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
import { CONTAINER_TIMEOUT_MS } from './support/timeouts.ts';

const OK = 200;
const CONFLICT = 409;
const RECT = { x: 0, y: 0, width: 640, height: 480 };
const { propose_edits, direct_all } = PlanningWritePolicy.enum;

let testDb: TestDatabase;
let auth: AuthApp;
let team: TeamFixture;
let author: UserFixture;
let token: string;
let seed: PlanningTestSeed;

const call = <T>(name: string, args: Record<string, unknown>) =>
  callMcpTool<T>(auth, token, name, {
    projectKey: 'ATLAS',
    documentId: seed.screensDocId,
    ...args,
  });

async function editCanvas(
  intent: string,
  ...ops: object[]
): Promise<PlanningAgentEditResult> {
  const res = await call<PlanningAgentEditResult>('edit_screen_canvas', {
    intent,
    ops,
  });
  expect(res.isError, JSON.stringify(res.body)).toBe(false);
  return res.body;
}

const frame = (name: string, extra: object = {}) => ({
  op: 'add_node',
  type: 'frame',
  rect: RECT,
  name,
  ...extra,
});
const childOf = (parentRef: string, text: string) => ({
  op: 'add_node',
  type: 'text',
  parentRef,
  rect: RECT,
  text,
});
const designate = (frameId: string | null) => ({
  op: 'set_start_screen',
  frameId,
});

async function setPolicy(policy: PlanningWritePolicy): Promise<void> {
  await testDb.db.tenant(team.id).project.update({
    where: { id: team.projectDirectId },
    data: { settings: { agentPlanningWritePolicy: policy } },
  });
}

/** 저장된 문서의 노드 이름(가나다순)과 시작 화면 */
async function savedCanvas(): Promise<{ names: string[]; start: string[] }> {
  const { state } = await testDb.db
    .tenant(team.id)
    .documentContent.findUniqueOrThrow({
      where: { documentId: seed.screensDocId },
    });
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, state);
    const live = [...doc.getMap<Y.Map<unknown>>(DocShare.Items)].filter(
      ([, item]) => item.get('deleted') !== true,
    );
    return {
      names: live.map(([, item]) => String(item.get('name'))).sort(),
      start: live
        .filter(([, item]) => item.get('start') === true)
        .map(([id]) => id),
    };
  } finally {
    doc.destroy();
  }
}

const proposalsPath = () =>
  `/workspaces/${team.slug}/projects/ATLAS/documents/${seed.screensDocId}/proposals`;

async function proposalOf(id: string): Promise<DocumentProposalItem> {
  const res = await restRequest(auth, proposalsPath(), author.cookie);
  const { items } = (await res.json()) as DocumentProposalList;
  return items.find((item) => item.id === id)!;
}

const accept = (id: string) =>
  restRequest(auth, `${proposalsPath()}/${id}/accept`, author.cookie, {
    method: 'POST',
  });

beforeAll(async () => {
  testDb = await startTestDatabase();
  auth = await startAuthApp(testDb.databaseUrl);
  const ctx = { testDb, auth };
  team = await createTeam(ctx, 'Start Screen');
  author = await createMember(ctx, team, 'member');
  const pat = await createPat(auth, team, author.cookie, {
    name: 'Writer',
    scopes: ['read', 'write'],
  });
  token = pat.token;
  seed = await seedPlanningFixture(testDb, team, author);
}, CONTAINER_TIMEOUT_MS);

afterAll(async () => {
  await auth.app.close();
  await testDb.stop();
});

/** 시작 화면을 새로 만든 화면으로 정해 둔다. 만든 화면 id를 돌려준다 */
async function startWith(name: string): Promise<string> {
  await setPolicy(direct_all);
  const { applied } = await editCanvas('시작 화면 준비', designate(null), {
    ...frame(name, { start: true }),
  });
  await setPolicy(propose_edits);
  return applied!.createdIds[0]!;
}

describe('시작 화면이 없는 문서 (#518)', () => {
  it('start: true가 섞인 여러 화면을 모두 바로 반영하고 제안을 만들지 않는다', async () => {
    await setPolicy(propose_edits);
    const { applied, proposal } = await editCanvas(
      '주요 화면 생성',
      frame('홈', { ref: 'home', start: true }),
      childOf('home', '환영합니다'),
      frame('로그인'),
    );
    expect(proposal).toBeNull();
    expect(applied?.createdIds).toHaveLength(3);
    expect((await savedCanvas()).start).toEqual([applied!.createdIds[0]]);
  });

  it('set_start_screen도 바로 반영하고, 처음 정한 것이라 에이전트가 되돌릴 수 있다', async () => {
    await setPolicy(direct_all);
    const made = await editCanvas(
      '시작 화면 해제',
      designate(null),
      frame('소개'),
    );
    await setPolicy(propose_edits);
    const { applied, proposal } = await editCanvas(
      '시작 화면 지정',
      designate(made.applied!.createdIds[0]!),
    );
    expect(proposal).toBeNull();
    const reverted = await call('revert_change', {
      changeId: applied!.changeId,
    });
    expect(reverted.isError, JSON.stringify(reverted.body)).toBe(false);
    expect((await savedCanvas()).start).toEqual([]);
  });
});

describe('시작 화면이 있는 문서 (#518)', () => {
  it('화면과 딸린 내용은 바로 반영하고 지정만 제안한다. 수락하면 시작 화면만 바뀐다', async () => {
    const oldStart = await startWith('기존 홈');
    const { applied, proposal } = await editCanvas(
      '주요 앱 화면 생성',
      frame('새 홈', { ref: 'home', start: true }),
      childOf('home', '새 안내'),
    );
    const newHome = applied!.createdIds[0]!;
    expect(applied!.createdIds).toHaveLength(2);
    expect(proposal).toMatchObject({
      opsCount: 1,
      changes: [
        {
          opKind: 'edit',
          label: '시작 화면 설정',
          before: '기존 홈',
          after: '새 홈',
        },
      ],
    });
    expect(proposal!.notice).toContain('다시 만들지');
    const before = await savedCanvas();
    expect(before.start).toEqual([oldStart]);

    const item = await proposalOf(proposal!.id);
    expect(item.intent).toBe('시작 화면 설정 (요청: 주요 앱 화면 생성)');
    expect(item.conflicted).toBe(false);

    // 수락을 기다리는 동안 새 화면을 다듬어도 지정 제안은 그대로 수락할 수 있다
    await setPolicy(direct_all);
    await editCanvas('새 홈 다듬기', {
      op: 'update_node',
      nodeId: newHome,
      rect: { x: 900 },
    });
    expect((await accept(proposal!.id)).status).toBe(OK);
    const after = await savedCanvas();
    expect(after.start).toEqual([newHome]);
    expect(after.names).toEqual(before.names);
  });

  it('요청 전체가 제안이면 제목을 바꾸지 않는다', async () => {
    const id = await startWith('메인');
    const { applied, proposal } = await editCanvas('메인 이름 변경', {
      op: 'update_node',
      nodeId: id,
      patch: { name: '대문' },
    });
    expect(applied).toBeNull();
    expect((await proposalOf(proposal!.id)).intent).toBe('메인 이름 변경');
  });

  it('열린 동안 시작 화면이 바뀌면 충돌로 막고, 수락에 실패한 뒤에도 이유를 사람이 읽는 말로 알려 준다', async () => {
    await startWith('처음 홈');
    const first = await editCanvas('가', frame('가', { start: true }));
    const second = await editCanvas('나', frame('나', { start: true }));
    expect((await accept(second.proposal!.id)).status).toBe(OK);

    const reasons = ["시작 화면이 이미 '나' 프레임으로 정해졌습니다"];
    const id = first.proposal!.id;
    expect(await proposalOf(id)).toMatchObject({
      conflicted: true,
      conflictReasons: reasons,
    });

    const refused = await accept(id);
    expect(refused.status).toBe(CONFLICT);
    const problem = (await refused.json()) as { code: string; detail: string };
    expect(problem.code).toBe(ErrorCode.ProposalConflict);
    expect(problem.detail).toContain('지금 문서를 확인');
    expect(await proposalOf(id)).toMatchObject({
      status: 'conflicted',
      conflictReasons: reasons,
    });
  });
});
