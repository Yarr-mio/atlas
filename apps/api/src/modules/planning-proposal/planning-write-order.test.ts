import {
  addScreenNode,
  ensureSchemaVersion,
  selectScreenNodes,
} from '@polaris/doc-model';
import {
  PlanningKind,
  PlanningWritePolicy,
  ScreenClickAction,
  type ScreenEditOp,
  ScreenNodeType,
} from '@polaris/schema';
import { beforeEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  applyPlanningPayload,
  buildOpsPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import {
  partitionPlanningOps,
  resolveProposedOps,
} from '@/modules/planning-proposal/planning-write-split.ts';

const RECT = { x: 0, y: 0, width: 400, height: 300 };
const { propose_all, propose_edits, propose_creates } =
  PlanningWritePolicy.enum;
const { frame, rectangle } = ScreenNodeType.enum;

let doc: Y.Doc;
beforeEach(() => {
  doc = new Y.Doc();
  ensureSchemaVersion(doc);
});

const add = (
  name: string,
  parent: string | null = null,
  type: ScreenNodeType = frame,
) => addScreenNode(doc, { type, parent, rect: RECT, name })!;
const designate = (frameId: string | null): ScreenEditOp => ({
  op: 'set_start_screen',
  frameId,
});
const move = (nodeId: string, parent: string | null): ScreenEditOp => ({
  op: 'move_node',
  nodeId,
  parent,
});
const newHome: ScreenEditOp = {
  op: 'add_node',
  type: frame,
  rect: RECT,
  name: '홈',
  start: true,
};
const startNames = () =>
  selectScreenNodes(doc)
    .filter(({ start }) => start)
    .map(({ name }) => name);

/** 바로 반영분을 쓰고, 남은 제안을 수락하는 함수를 돌려준다 */
function write(policy: PlanningWritePolicy, ...ops: ScreenEditOp[]) {
  const payloadOf = (items: Parameters<typeof buildOpsPayload>[1]) =>
    buildOpsPayload(PlanningKind.enum.screens, items);
  const split = partitionPlanningOps(doc, policy, payloadOf(ops));
  const { createdRefs } = applyPlanningPayload(doc, payloadOf(split.directOps));
  const proposed = resolveProposedOps(split.proposedOps, createdRefs);
  return {
    proposed: proposed.map(({ op }) => op),
    accept: () => applyPlanningPayload(doc, payloadOf(proposed)),
  };
}

describe('앞선 연산이 제안되면 그 결과에 기대는 연산도 함께 제안한다 (#518)', () => {
  it('화면 안의 프레임을 밖으로 옮기고 시작 화면으로 정한다', () => {
    const inner = add('안쪽', add('바깥'));
    const { proposed, accept } = write(
      propose_edits,
      move(inner, null),
      designate(inner),
    );
    expect(proposed).toEqual(['move_node', 'set_start_screen']);
    expect(startNames()).toEqual([]);
    accept();
    expect(startNames()).toEqual(['안쪽']);
  });

  it('프레임 밖의 버튼을 안으로 옮기고 클릭 동작을 건다', () => {
    const [login, button] = [add('로그인'), add('버튼', null, rectangle)];
    const { proposed, accept } = write(propose_edits, move(button, login), {
      op: 'set_click_action',
      nodeId: button,
      action: ScreenClickAction.enum.back,
    });
    expect(proposed).toEqual(['move_node', 'set_click_action']);
    accept();
    expect(
      selectScreenNodes(doc).find(({ id }) => id === button)?.clickAction,
    ).toBe(ScreenClickAction.enum.back);
  });

  it('옮기지 않아도 할 수 있는 연산은 그대로 바로 반영한다', () => {
    const [home, login] = [add('홈'), add('로그인')];
    const { proposed } = write(
      propose_edits,
      move(login, home),
      designate(home),
    );
    expect(proposed).toEqual(['move_node']);
    expect(startNames()).toEqual(['홈']);
  });

  it('시작 화면을 정하는 제안 뒤의 해제는 순서가 뒤집히지 않는다', () => {
    const { accept } = write(propose_creates, newHome, designate(null));
    accept();
    expect(startNames()).toEqual([]);
  });

  it('안쪽 프레임을 정하는 제안 뒤에 만든 시작 화면은 지정만 이어서 제안한다', () => {
    const inner = add('안쪽', add('바깥'));
    const { proposed, accept } = write(
      propose_edits,
      move(inner, null),
      designate(inner),
      newHome,
    );
    expect(proposed).toEqual([
      'move_node',
      'set_start_screen',
      'set_start_screen',
    ]);
    accept();
    expect(startNames()).toEqual(['홈']);
  });
});

describe('시작 화면이 없는데 해제하는 연산은 검토할 것이 없다 (#518)', () => {
  it('propose_edits: 해제한 뒤 만든 시작 화면을 지우는 제안을 남기지 않는다', () => {
    const { proposed } = write(propose_edits, designate(null), newHome);
    expect(proposed).toEqual([]);
    expect(startNames()).toEqual(['홈']);
  });

  it('propose_all: 정책대로 모두 제안한다', () => {
    const { proposed } = write(propose_all, designate(null), newHome);
    expect(proposed).toEqual(['set_start_screen', 'add_node']);
  });
});
