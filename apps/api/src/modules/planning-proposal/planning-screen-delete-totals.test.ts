import { DocShare, ensureSchemaVersion } from '@polaris/doc-model';
import { PlanningKind, type ScreenEditOp } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  applyPlanningPayload,
  buildOpsPayload,
  summarizePlanningPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';

const ADD_OPS = new Set<ScreenEditOp['op']>(['add_node', 'add_description']);
const RECT_FRAME = { x: 0, y: 0, width: 400, height: 300 };
const RECT_BOX = { x: 10, y: 20, width: 100, height: 40 };
const MOVED_OUT_TOTAL = 2;
const MOVED_IN_TOTAL = 5;
/** 프레임 1 + 하위 2 + 디스크립션 1 */
const DESCRIBED_TOTAL = 4;

const makePayload = (ops: readonly ScreenEditOp[]) =>
  buildOpsPayload(PlanningKind.enum.screens, ops);
const applyScreens = (doc: Y.Doc, ops: readonly ScreenEditOp[]) =>
  applyPlanningPayload(doc, makePayload(ops));

describe('삭제 건수는 같은 제안의 앞선 연산을 반영한다 (#440)', () => {
  const seed = () => {
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    const [login, home, button, label] = applyScreens(doc, [
      {
        op: 'add_node',
        ref: 'login',
        type: 'frame',
        rect: RECT_FRAME,
        name: '로그인',
      },
      { op: 'add_node', type: 'frame', rect: RECT_FRAME, name: '홈' },
      {
        op: 'add_node',
        type: 'rectangle',
        parentRef: 'login',
        rect: RECT_BOX,
        name: '확인',
      },
      {
        op: 'add_node',
        type: 'text',
        parentRef: 'login',
        rect: RECT_BOX,
        text: '제목',
      },
    ]).createdIds as [string, string, string, string];
    return { doc, login, home, button, label };
  };
  const liveCount = (doc: Y.Doc) =>
    [...doc.getMap<Y.Map<unknown>>(DocShare.Items).values()].filter(
      (item) => item.get('deleted') !== true,
    ).length;
  /** 요약에 적힌 총 건수와 실제로 지워진 건수를 함께 돌려준다 */
  const countDeleted = (doc: Y.Doc, ops: readonly ScreenEditOp[]) => {
    const label = summarizePlanningPayload(makePayload(ops), doc).at(-1)?.label;
    const added = ops.filter(({ op }) => ADD_OPS.has(op)).length;
    const before = liveCount(doc) + added;
    applyScreens(doc, ops);
    return { label, removed: before - liveCount(doc) };
  };

  it('밖으로 옮긴 노드는 세지 않는다', () => {
    const { doc, login, home, button } = seed();
    const { label, removed } = countDeleted(doc, [
      { op: 'move_node', nodeId: button, parent: home },
      { op: 'delete_nodes', nodeIds: [login] },
    ]);
    expect(removed).toBe(MOVED_OUT_TOTAL);
    expect(label).toContain(`총 ${MOVED_OUT_TOTAL}건`);
  });

  it('안으로 옮기거나 추가한 노드는 함께 센다', () => {
    const { doc, home, button } = seed();
    const { label, removed } = countDeleted(doc, [
      { op: 'move_node', nodeId: button, parent: home },
      { op: 'add_node', type: 'rectangle', parent: home, rect: RECT_BOX },
      {
        op: 'add_node',
        ref: 'card',
        type: 'frame',
        parent: home,
        rect: RECT_BOX,
      },
      {
        op: 'add_node',
        type: 'text',
        parentRef: 'card',
        rect: RECT_BOX,
        text: '카드',
      },
      { op: 'delete_nodes', nodeIds: [home] },
    ]);
    expect(removed).toBe(MOVED_IN_TOTAL);
    expect(label).toContain(`총 ${MOVED_IN_TOTAL}건`);
  });

  it('먼저 지운 노드는 다시 세지 않는다', () => {
    const { doc, login, label: text } = seed();
    const summaries = summarizePlanningPayload(
      makePayload([
        { op: 'delete_nodes', nodeIds: [text] },
        { op: 'delete_nodes', nodeIds: [login] },
      ]),
      doc,
    );
    expect(summaries[0]?.label).toBe('캔버스 노드 1건 삭제');
    expect(summaries[1]?.label).toContain(`총 ${MOVED_OUT_TOTAL}건`);
  });

  it('앞에서 더하거나 지운 디스크립션을 반영한다', () => {
    const describe = (targetNodeId: string): ScreenEditOp => ({
      op: 'add_description',
      targetNodeId,
      title: '설명',
      body: '',
    });
    const added = seed();
    const withAdded = countDeleted(added.doc, [
      describe(added.button),
      { op: 'delete_nodes', nodeIds: [added.login] },
    ]);
    expect(withAdded.removed).toBe(DESCRIBED_TOTAL);
    expect(withAdded.label).toContain(`총 ${DESCRIBED_TOTAL}건`);

    const removed = seed();
    const [descriptionId] = applyScreens(removed.doc, [
      describe(removed.button),
    ]).createdIds as [string];
    const withRemoved = countDeleted(removed.doc, [
      { op: 'delete_description', descriptionId },
      { op: 'delete_nodes', nodeIds: [removed.login] },
    ]);
    // 지운 디스크립션 1건은 앞 연산의 몫이다
    expect(withRemoved.removed).toBe(DESCRIBED_TOTAL);
    expect(withRemoved.label).toContain(`총 ${DESCRIBED_TOTAL - 1}건`);
  });

  it('적용할 수 없는 이동은 건너뛰고 센다', () => {
    const { doc, login, home, button, label: text } = seed();
    const totalAfter = (parent: string) =>
      summarizePlanningPayload(
        makePayload([
          { op: 'move_node', nodeId: login, parent },
          { op: 'delete_nodes', nodeIds: [login] },
        ]),
        doc,
      ).at(-1)?.label;
    expect(totalAfter(text)).toContain('총 3건');
    expect(totalAfter(login)).toContain('총 3건');

    applyScreens(doc, [{ op: 'delete_nodes', nodeIds: [home] }]);
    const conflicted = summarizePlanningPayload(
      makePayload([
        { op: 'move_node', nodeId: button, parent: home },
        { op: 'delete_nodes', nodeIds: [login] },
      ]),
      doc,
    );
    expect(conflicted.at(-1)?.label).toContain('총 3건');
  });

  it('자기 하위로는 옮길 수 없으므로 그 하위를 지워도 자신은 세지 않는다', () => {
    const { doc, login } = seed();
    const [, inner] = applyScreens(doc, [
      {
        op: 'add_node',
        ref: 'card',
        type: 'frame',
        parent: login,
        rect: RECT_BOX,
      },
      { op: 'add_node', type: 'frame', parentRef: 'card', rect: RECT_BOX },
    ]).createdIds as [string, string];
    const summaries = summarizePlanningPayload(
      makePayload([
        { op: 'move_node', nodeId: login, parent: inner },
        { op: 'delete_nodes', nodeIds: [inner] },
      ]),
      doc,
    );
    expect(summaries.at(-1)?.label).toBe('캔버스 노드 1건 삭제');
  });

  it('이미 지운 노드가 섞여 적용할 수 없는 삭제는 뒤 삭제의 건수를 줄이지 않는다', () => {
    const { doc, login, home, button } = seed();
    applyScreens(doc, [{ op: 'delete_nodes', nodeIds: [home] }]);
    const summaries = summarizePlanningPayload(
      makePayload([
        { op: 'delete_nodes', nodeIds: [login, home] },
        { op: 'delete_nodes', nodeIds: [button] },
      ]),
      doc,
    );
    expect(summaries.at(-1)?.label).toBe('캔버스 노드 1건 삭제');
  });

  it('요약은 문서를 바꾸지 않고, 이미 반영된 제안도 요약한다', () => {
    const { doc, login, home, button } = seed();
    const payload = makePayload([
      { op: 'move_node', nodeId: button, parent: home },
      { op: 'delete_nodes', nodeIds: [login] },
    ]);
    const before = liveCount(doc);
    summarizePlanningPayload(payload, doc);
    expect(liveCount(doc)).toBe(before);

    applyPlanningPayload(doc, payload);
    const summaries = summarizePlanningPayload(payload, doc);
    expect(summaries).toHaveLength(payload.ops.length);
    expect(summaries.at(-1)?.label).toBe('캔버스 노드 0건 삭제');
  });
});
