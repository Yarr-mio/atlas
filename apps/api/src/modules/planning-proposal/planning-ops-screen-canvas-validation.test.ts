import {
  DocShare,
  ensureSchemaVersion,
  selectScreenNodes,
} from '@polaris/doc-model';
import {
  ErrorCode,
  PlanningKind,
  ScreenCanvasEditOp,
  type ScreenEditOp,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  applyPlanningPayload,
  buildOpsPayload,
} from '@/modules/planning-proposal/planning-ops-dispatcher.ts';

const MISSING_UUID = '00000000-0000-4000-8000-000000000099';
const RECT_FRAME = { x: 0, y: 0, width: 400, height: 300 };
const RECT_BOX = { x: 10, y: 20, width: 100, height: 40 };
const RECT_LINE = { x: 0, y: 0, width: 100, height: 50 };
const DOUBLE_W = 200;
const DOUBLE_H = 100;

const newDoc = () => {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  return doc;
};
const applyScreens = (doc: Y.Doc, ops: readonly ScreenEditOp[]) =>
  applyPlanningPayload(doc, buildOpsPayload(PlanningKind.enum.screens, ops));

describe('screen canvas validation & resize fixes (#34 #35 #37 #38 #39 #40)', () => {
  it('#34 #35 스키마가 잘못된 타입 필드 · 클릭 조합 · 빈 update_node · 알 수 없는 키를 거부한다', () => {
    const invalidOps: unknown[] = [
      { op: 'add_node', type: 'rectangle', rect: RECT_BOX, text: '오류' },
      {
        op: 'add_node',
        type: 'rectangle',
        rect: RECT_BOX,
        points: [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
      },
      { op: 'add_node', type: 'rectangle', rect: RECT_BOX, asset: 'img.png' },
      { op: 'add_node', type: 'rectangle', rect: RECT_BOX, screenId: 'S01' },
      { op: 'add_node', type: 'rectangle', rect: RECT_BOX, start: true },
      {
        op: 'add_node',
        type: 'frame',
        parentRef: 'root',
        rect: RECT_BOX,
        start: true,
      },
      {
        op: 'add_node',
        type: 'rectangle',
        rect: RECT_BOX,
        clickTargetRef: 'home',
      },
      {
        op: 'add_node',
        type: 'rectangle',
        rect: RECT_BOX,
        clickAction: 'navigate',
      },
      {
        op: 'add_node',
        type: 'rectangle',
        parent: MISSING_UUID,
        parentRef: 'p',
        rect: RECT_BOX,
      },
      {
        op: 'add_node',
        type: 'rectangle',
        rect: RECT_BOX,
        clickTarget: MISSING_UUID,
        clickTargetRef: 'h',
        clickAction: 'navigate',
      },
      { op: 'add_node', type: 'rectangle', rect: RECT_BOX, unknownKey: true },
      { op: 'update_node', nodeId: MISSING_UUID },
      { op: 'update_node', nodeId: MISSING_UUID, name: 'Z' },
    ];
    for (const op of invalidOps) {
      expect(ScreenCanvasEditOp.safeParse(op).success, JSON.stringify(op)).toBe(
        false,
      );
    }
  });

  it('#37 #38 #39 #40 안쪽 프레임 시작 거부 · 선 points 비례 조정 · 중복 ref · 누락 ID 삭제 거부', () => {
    const doc = newDoc();
    const [outer, inner, lineId] = applyScreens(doc, [
      {
        op: 'add_node',
        ref: 'o',
        type: 'frame',
        rect: RECT_FRAME,
        name: 'Outer',
        start: true,
      },
      {
        op: 'add_node',
        ref: 'i',
        type: 'frame',
        parentRef: 'o',
        rect: RECT_BOX,
        name: 'Inner',
      },
      {
        op: 'add_node',
        type: 'line',
        rect: RECT_LINE,
        points: [
          { x: 0, y: 0 },
          { x: RECT_LINE.width, y: RECT_LINE.height },
        ],
      },
    ]).createdIds as [string, string, string];

    expect(() =>
      applyScreens(doc, [{ op: 'set_start_screen', frameId: inner }]),
    ).toThrow();
    expect(selectScreenNodes(doc).find((n) => n.id === outer)?.start).toBe(
      true,
    );

    applyScreens(doc, [
      {
        op: 'update_node',
        nodeId: lineId,
        rect: { width: DOUBLE_W, height: DOUBLE_H },
      },
    ]);
    const linePoints = doc
      .getMap<Y.Map<unknown>>(DocShare.Items)
      .get(lineId)
      ?.get('points');
    expect(linePoints).toBe(`0,0 ${DOUBLE_W},${DOUBLE_H}`);

    expect(() =>
      applyScreens(doc, [
        { op: 'add_node', ref: 'dup', type: 'rectangle', rect: RECT_BOX },
        { op: 'add_node', ref: 'dup', type: 'rectangle', rect: RECT_BOX },
      ]),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.DocumentValidationFailed }),
    );

    expect(() =>
      applyScreens(doc, [
        { op: 'delete_nodes', nodeIds: [inner, MISSING_UUID] },
      ]),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.DocumentValidationFailed }),
    );
    expect(selectScreenNodes(doc).some((n) => n.id === inner)).toBe(true);
  });
});
