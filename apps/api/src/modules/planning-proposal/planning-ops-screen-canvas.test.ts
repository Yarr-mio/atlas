import { ensureSchemaVersion } from '@polaris/doc-model';
import {
  ErrorCode,
  PlanningKind,
  PlanningWritePolicy,
  type ScreenEditOp,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { applyInverseOps } from '@/modules/document/document-inverse-ops.ts';
import {
  applyPlanningPayload,
  buildOpsPayload,
  summarizePlanningPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import {
  computeProposalTargetHashes,
  detectProposalConflicts,
} from '@/modules/planning-proposal/planning-target-hashes.ts';
import { partitionPlanningOps } from '@/modules/planning-proposal/planning-write-split.ts';

const RECT_FRAME = { x: 0, y: 0, width: 400, height: 300 };
const RECT_BOX = { x: 10, y: 20, width: 100, height: 40 };
const NEW_X = 50;
/** 프레임 + 디스크립션. 버튼은 앞선 move_node로 빠진다(#440) */
const CLOSURE_TOTAL = 2;

const newDoc = () => {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
};
const makePayload = (ops: readonly ScreenEditOp[]) =>
  buildOpsPayload(PlanningKind.enum.screens, ops);
const applyScreens = (doc: Y.Doc, ops: readonly ScreenEditOp[]) =>
  applyPlanningPayload(doc, makePayload(ops));

describe('screen canvas proposal & revert fixes (#27 #28 #30 #31 #32 #33)', () => {
  it('#27 delete_nodes 해시는 하위 노드 수정 · 신규 자식 · 디스크립션 변경을 충돌로 잡는다', () => {
    const doc = newDoc();
    const [frameId, textId] = applyScreens(doc, [
      { op: 'add_node', ref: 'f', type: 'frame', rect: RECT_FRAME, name: 'A' },
      {
        op: 'add_node',
        type: 'text',
        parentRef: 'f',
        rect: RECT_BOX,
        text: '제목',
      },
    ]).createdIds as [string, string];
    const [descId] = applyScreens(doc, [
      {
        op: 'add_description',
        targetNodeId: frameId,
        title: '설명',
        body: '초기',
      },
    ]).createdIds as [string];
    const delPayload = makePayload([
      { op: 'delete_nodes', nodeIds: [frameId] },
    ]);
    const baseHashes = computeProposalTargetHashes(doc, delPayload);
    const snap = Y.encodeStateAsUpdate(doc);

    const mutateAndCheck = (ops: readonly ScreenEditOp[]) => {
      const copy = newDoc();
      Y.applyUpdate(copy, snap);
      applyScreens(copy, ops);
      expect(
        detectProposalConflicts(copy, delPayload, baseHashes).length,
      ).toBeGreaterThan(0);
    };
    mutateAndCheck([
      { op: 'update_node', nodeId: textId, patch: { text: '수정' } },
    ]);
    mutateAndCheck([
      { op: 'add_node', type: 'rectangle', parent: frameId, rect: RECT_BOX },
    ]);
    mutateAndCheck([
      { op: 'update_description', descriptionId: descId, body: '변경' },
    ]);
  });

  it('#28 add_node(start:true)는 direct_all 외 모든 정책에서 제안되고 ref 연결 연산과 묶인다', () => {
    const startFrame: ScreenEditOp = {
      op: 'add_node',
      ref: 'login',
      type: 'frame',
      rect: RECT_FRAME,
      start: true,
    };
    const childBtn: ScreenEditOp = {
      op: 'add_node',
      type: 'rectangle',
      parentRef: 'login',
      rect: RECT_BOX,
    };
    const unrelated: ScreenEditOp = {
      op: 'add_node',
      type: 'rectangle',
      rect: RECT_BOX,
    };
    const { propose_edits, propose_creates, propose_all, direct_all } =
      PlanningWritePolicy.enum;
    const doc = newDoc();
    const directWith = (policy: PlanningWritePolicy) =>
      partitionPlanningOps(doc, policy, makePayload([startFrame])).directOps;
    expect(directWith(propose_edits)).toEqual([]);
    expect(directWith(propose_creates)).toEqual([]);
    expect(directWith(propose_all)).toEqual([]);
    expect(directWith(direct_all)).toEqual([startFrame]);

    const split = partitionPlanningOps(
      doc,
      propose_edits,
      makePayload([startFrame, childBtn, unrelated]),
    );
    expect(split.directOps).toEqual([unrelated]);
    expect(split.proposedOps).toEqual([startFrame, childBtn]);
  });

  it('#30 삭제된 부모 또는 순환 부모로 되돌리면 revert_conflict가 발생한다', () => {
    const doc = newDoc();
    const [frameA, frameB, btn] = applyScreens(doc, [
      { op: 'add_node', ref: 'a', type: 'frame', rect: RECT_FRAME, name: 'A' },
      { op: 'add_node', ref: 'b', type: 'frame', rect: RECT_FRAME, name: 'B' },
      {
        op: 'add_node',
        type: 'rectangle',
        parentRef: 'a',
        rect: RECT_BOX,
        name: '버튼',
      },
    ]).createdIds as [string, string, string];
    const moveOut = applyScreens(doc, [
      { op: 'move_node', nodeId: btn, parent: frameB },
    ]);
    applyScreens(doc, [{ op: 'delete_nodes', nodeIds: [frameA] }]);
    expect(() => applyInverseOps(doc, moveOut.inverseOps)).toThrow(
      expect.objectContaining({ code: ErrorCode.DocumentRevertConflict }),
    );

    const docCycle = newDoc();
    const [a, b] = applyScreens(docCycle, [
      { op: 'add_node', ref: 'a', type: 'frame', rect: RECT_FRAME, name: 'A' },
      {
        op: 'add_node',
        type: 'frame',
        parentRef: 'a',
        rect: RECT_BOX,
        name: 'B',
      },
    ]).createdIds as [string, string];
    const unnestB = applyScreens(docCycle, [
      { op: 'move_node', nodeId: b, parent: null },
    ]);
    applyScreens(docCycle, [{ op: 'move_node', nodeId: a, parent: b }]);
    expect(() => applyInverseOps(docCycle, unnestB.inverseOps)).toThrow(
      expect.objectContaining({ code: ErrorCode.DocumentRevertConflict }),
    );
  });

  it('#31 제안 요약에 위치·디자인 전후 값, 이동 부모, 클릭 대상, 하위 포함 삭제 건수가 담긴다', () => {
    const doc = newDoc();
    const [frameA, frameB, btn] = applyScreens(doc, [
      {
        op: 'add_node',
        ref: 'a',
        type: 'frame',
        rect: RECT_FRAME,
        name: '로그인',
        start: true,
      },
      { op: 'add_node', ref: 'b', type: 'frame', rect: RECT_FRAME, name: '홈' },
      {
        op: 'add_node',
        type: 'rectangle',
        parentRef: 'a',
        rect: RECT_BOX,
        name: '확인',
      },
    ]).createdIds as [string, string, string];
    applyScreens(doc, [
      {
        op: 'add_description',
        targetNodeId: frameA,
        title: '핀',
        body: '본문',
      },
    ]);

    const summaries = summarizePlanningPayload(
      makePayload([
        {
          op: 'update_node',
          nodeId: btn,
          rect: { x: NEW_X },
          patch: { fill: '#111111' },
        },
        { op: 'move_node', nodeId: btn, parent: frameB },
        {
          op: 'set_click_action',
          nodeId: btn,
          action: 'navigate',
          target: frameB,
        },
        { op: 'set_start_screen', frameId: frameB },
        { op: 'delete_nodes', nodeIds: [frameA] },
      ]),
      doc,
    );
    expect(summaries[0]?.targetLabel).toBe('확인');
    expect(summaries[0]?.before).toContain('x: 10');
    expect(summaries[0]?.after).toContain('fill: #111111');
    expect(summaries[1]).toMatchObject({ before: '로그인', after: '홈' });
    expect(summaries[2]).toMatchObject({ after: 'navigate → 홈' });
    expect(summaries[3]).toMatchObject({ before: '로그인', after: '홈' });
    expect(summaries[4]?.label).toContain(`총 ${CLOSURE_TOTAL}건`);
  });

  it('#32 #33 시작 화면 변경 충돌 감지 및 되돌리기 시 중복 시작 화면 방지', () => {
    const doc = newDoc();
    const [, frameB, frameC] = applyScreens(doc, [
      {
        op: 'add_node',
        type: 'frame',
        rect: RECT_FRAME,
        name: 'A',
        start: true,
      },
      { op: 'add_node', type: 'frame', rect: RECT_FRAME, name: 'B' },
      { op: 'add_node', type: 'frame', rect: RECT_FRAME, name: 'C' },
    ]).createdIds as [string, string, string];
    const proposals = [
      makePayload([{ op: 'set_start_screen', frameId: frameB }]),
      makePayload([{ op: 'set_start_screen', frameId: null }]),
      makePayload([
        { op: 'add_node', type: 'frame', rect: RECT_FRAME, start: true },
      ]),
    ];
    const hashes = proposals.map((p) => computeProposalTargetHashes(doc, p));
    applyScreens(doc, [{ op: 'set_start_screen', frameId: frameC }]);
    proposals.forEach((p, idx) => {
      expect(detectProposalConflicts(doc, p, hashes[idx])).toContain(
        'screens:start',
      );
    });

    const docDel = newDoc();
    const [a1, b1] = applyScreens(docDel, [
      {
        op: 'add_node',
        type: 'frame',
        rect: RECT_FRAME,
        name: 'A',
        start: true,
      },
      { op: 'add_node', type: 'frame', rect: RECT_FRAME, name: 'B' },
    ]).createdIds as [string, string];
    const delA = applyScreens(docDel, [{ op: 'delete_nodes', nodeIds: [a1] }]);
    applyScreens(docDel, [{ op: 'set_start_screen', frameId: b1 }]);
    expect(() => applyInverseOps(docDel, delA.inverseOps)).toThrow(
      expect.objectContaining({ code: ErrorCode.DocumentRevertConflict }),
    );

    const docClr = newDoc();
    const [, b2] = applyScreens(docClr, [
      {
        op: 'add_node',
        type: 'frame',
        rect: RECT_FRAME,
        name: 'A',
        start: true,
      },
      { op: 'add_node', type: 'frame', rect: RECT_FRAME, name: 'B' },
    ]).createdIds as [string, string];
    const clearStart = applyScreens(docClr, [
      { op: 'set_start_screen', frameId: null },
    ]);
    applyScreens(docClr, [{ op: 'set_start_screen', frameId: b2 }]);
    expect(() => applyInverseOps(docClr, clearStart.inverseOps)).toThrow(
      expect.objectContaining({ code: ErrorCode.DocumentRevertConflict }),
    );
  });
});
