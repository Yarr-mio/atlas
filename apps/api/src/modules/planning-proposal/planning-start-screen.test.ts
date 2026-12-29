import { ensureSchemaVersion, selectScreenNodes } from '@polaris/doc-model';
import {
  PlanningKind,
  PlanningWritePolicy,
  type ScreenEditOp,
} from '@polaris/schema';
import { beforeEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { applyInverseOps } from '@/modules/document/document-inverse-ops.ts';
import { describeConflicts } from '@/modules/planning-proposal/planning-conflict-reasons.ts';
import {
  applyPlanningPayload,
  buildOpsPayload,
  summarizePlanningPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import {
  computeProposalTargetHashes,
  detectProposalConflicts,
} from '@/modules/planning-proposal/planning-target-hashes.ts';
import {
  partitionPlanningOps,
  resolveProposedOps,
} from '@/modules/planning-proposal/planning-write-split.ts';

const RECT = { x: 0, y: 0, width: 400, height: 300 };
const { propose_all, propose_edits, propose_creates, direct_all } =
  PlanningWritePolicy.enum;

type AddNodeOp = Extract<ScreenEditOp, { op: 'add_node' }>;

const frame = (name: string, extra: Partial<AddNodeOp> = {}): AddNodeOp => ({
  op: 'add_node',
  type: 'frame',
  rect: RECT,
  name,
  ...extra,
});
const designate = (frameId: string | null): ScreenEditOp => ({
  op: 'set_start_screen',
  frameId,
});
const START_FRAME = frame('새 홈', { ref: 'home', start: true });
const CHILD: ScreenEditOp = {
  op: 'add_node',
  type: 'text',
  parentRef: 'home',
  rect: RECT,
  text: '환영합니다',
};

let doc: Y.Doc;
const payloadOf = (ops: readonly ScreenEditOp[]) =>
  buildOpsPayload(PlanningKind.enum.screens, ops);
const apply = (...ops: ScreenEditOp[]) =>
  applyPlanningPayload(doc, payloadOf(ops));
const addFrame = (name: string, extra?: Partial<AddNodeOp>) =>
  apply(frame(name, extra)).createdIds[0]!;
const split = (policy: PlanningWritePolicy, ...ops: ScreenEditOp[]) =>
  partitionPlanningOps(doc, policy, payloadOf(ops));

beforeEach(() => {
  doc = new Y.Doc();
  ensureSchemaVersion(doc);
});

describe('시작 화면으로 만드는 프레임: 만들기와 지정을 따로 판정한다 (#518)', () => {
  it.each([
    [propose_edits, true],
    [direct_all, true],
    [propose_creates, false],
    [propose_all, false],
  ])(
    '%s: 시작 화면이 없으면 둘 다 추가라 나누지 않는다',
    (policy, isDirect) => {
      const ops = [START_FRAME, CHILD];
      expect(split(policy, ...ops)).toMatchObject({
        directOps: isDirect ? ops : [],
        proposedOps: isDirect ? [] : ops,
      });
    },
  );

  it.each([
    [direct_all, true],
    [propose_creates, false],
    [propose_all, false],
  ])(
    '%s: 시작 화면이 있어도 화면과 지정이 같은 쪽이라 나누지 않는다',
    (policy, isDirect) => {
      addFrame('홈', { start: true });
      const ops = [START_FRAME, CHILD];
      expect(split(policy, ...ops)).toMatchObject({
        directOps: isDirect ? ops : [],
        proposedOps: isDirect ? [] : ops,
      });
    },
  );

  it('propose_edits: 시작 화면이 있으면 화면과 딸린 내용은 바로, 지정만 제안하고 만든 화면을 가리킨다', () => {
    addFrame('홈', { start: true });
    const { directOps, proposedOps } = split(propose_edits, START_FRAME, CHILD);
    expect(directOps).toEqual([{ ...START_FRAME, start: false }, CHILD]);

    const { createdIds, createdRefs } = applyPlanningPayload(
      doc,
      buildOpsPayload(PlanningKind.enum.screens, directOps),
    );
    const resolved = resolveProposedOps(proposedOps, createdRefs);
    expect(resolved).toEqual([designate(createdIds[0]!)]);
    expect(
      summarizePlanningPayload(
        buildOpsPayload(PlanningKind.enum.screens, resolved),
        doc,
      ),
    ).toEqual([
      {
        opKind: 'edit',
        label: '시작 화면 설정',
        before: '홈',
        after: '새 홈',
      },
    ]);
  });

  it('ref가 없는 화면이 여럿이어도 저마다 만든 화면을 가리킨다', () => {
    addFrame('홈', { start: true });
    const { directOps, proposedOps } = split(
      propose_edits,
      frame('가', { start: true }),
      frame('나', { start: true }),
    );
    const { createdIds, createdRefs } = applyPlanningPayload(
      doc,
      buildOpsPayload(PlanningKind.enum.screens, directOps),
    );
    expect(resolveProposedOps(proposedOps, createdRefs)).toEqual(
      createdIds.map(designate),
    );
  });

  it('set_start_screen도 시작 화면이 없으면 추가, 있으면 수정으로 나눈다', () => {
    const op = designate(addFrame('홈'));
    expect(split(propose_edits, op).directOps).toEqual([op]);
    expect(split(propose_creates, op).directOps).toEqual([]);
    addFrame('로그인', { start: true });
    expect(split(propose_edits, op).directOps).toEqual([]);
    expect(split(propose_creates, op).directOps).toEqual([op]);
  });

  describe('시작 화면이 다른 화면 안으로 옮겨졌을 때', () => {
    const startNames = () =>
      selectScreenNodes(doc)
        .filter(({ start }) => start)
        .map(({ name }) => name);
    let outer: string;
    beforeEach(() => {
      const home = addFrame('홈', { start: true });
      outer = addFrame('바깥');
      apply({ op: 'move_node', nodeId: home, parent: outer });
    });

    it('propose_edits: 사람이 정한 시작 표시를 바로 지우지 않고 제안한다', () => {
      expect(split(propose_edits, designate(outer)).directOps).toEqual([]);
      const { directOps } = split(propose_edits, START_FRAME);
      apply(...(directOps as ScreenEditOp[]));
      expect(startNames()).toEqual(['홈']);
    });

    it('지정을 바꾼 뒤 되돌리면 원래 시작 표시가 돌아온다', () => {
      const { inverseOps } = apply(designate(outer));
      expect(startNames()).toEqual(['바깥']);
      applyInverseOps(doc, inverseOps);
      expect(startNames()).toEqual(['홈']);
    });
  });
});

describe('시작 화면 지정 제안의 충돌 (#518)', () => {
  /** 지금 문서를 기준으로 제안을 두고, 그 뒤 어긋난 항목을 읽는 함수를 돌려준다 */
  function propose(...ops: ScreenEditOp[]) {
    const payload = payloadOf(ops);
    const base = computeProposalTargetHashes(doc, payload);
    return () => detectProposalConflicts(doc, payload, base);
  }

  it('가리키는 화면의 이름 · 위치 · 내용이 바뀌어도 충돌이 아니다', () => {
    addFrame('홈', { start: true });
    const next = addFrame('로그인');
    const conflicts = propose(designate(next));
    apply({
      op: 'update_node',
      nodeId: next,
      rect: { x: 900 },
      patch: { name: '새 로그인' },
    });
    expect(conflicts()).toEqual([]);
  });

  it('화면 전체를 기준으로 저장한 예전 제안도 화면이 남아 있으면 수락할 수 있다', () => {
    addFrame('홈', { start: true });
    const payload = payloadOf([designate(addFrame('로그인'))]);
    const stored = {
      ...computeProposalTargetHashes(doc, payload),
      'item:예전-방식': '화면 전체 해시',
    };
    expect(detectProposalConflicts(doc, payload, stored)).toEqual([]);
  });

  it('그사이 시작 화면이 정해지면 충돌이고, 어느 화면인지 알려 준다', () => {
    const [home, login] = [addFrame('홈'), addFrame('로그인')];
    const conflicts = propose(designate(login));
    apply(designate(home));
    expect(conflicts()).toEqual(['screens:start']);
    expect(describeConflicts(doc, conflicts())).toEqual([
      "시작 화면이 이미 '홈' 프레임으로 정해졌습니다",
    ]);

    const afterSet = propose(designate(login));
    apply(designate(null));
    expect(describeConflicts(doc, afterSet())).toEqual([
      '시작 화면 지정이 해제되었습니다',
    ]);
  });

  it('가리키는 화면을 지우거나 다른 화면 안으로 옮기면 충돌이다', () => {
    const home = addFrame('홈', { start: true });
    const [login, detail] = [addFrame('로그인'), addFrame('상세')];
    const afterDelete = propose(designate(login));
    const afterMove = propose(designate(detail));
    apply(
      { op: 'delete_nodes', nodeIds: [login] },
      { op: 'move_node', nodeId: detail, parent: home },
    );
    expect(describeConflicts(doc, afterDelete())).toEqual([
      "'로그인' 항목이 지워졌습니다",
    ]);
    expect(describeConflicts(doc, afterMove())).toEqual([
      "'상세' 항목이 바뀌었습니다",
    ]);
  });
});
