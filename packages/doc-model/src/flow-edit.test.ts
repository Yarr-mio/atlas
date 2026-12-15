import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  addFlow,
  addFlowEdge,
  addFlowStep,
  FLOW_STEP_SIZE,
  seedFlow,
} from './flow-commands.ts';
import {
  setFlowEdgeBend,
  setFlowEdgeEnds,
  setFlowEdgeRoute,
  setFlowStepDesign,
  setFlowStepType,
} from './flow-edit-commands.ts';
import { selectFlowCanvas, selectFlows } from './flow-selectors.ts';
import { checkDocument } from './json.ts';
import { newDoc } from './policy-test-fixture.ts';

const ORIGIN = {};

function setup() {
  const doc = newDoc();
  seedFlow(doc);
  const flowId = selectFlows(doc)[0]!.id;
  const start = selectFlowCanvas(doc, flowId).steps[0]!.id;
  const action = addFlowStep(doc, {
    flowId,
    stepType: 'action',
    at: { x: 0, y: 200 },
  })!;
  const end = addFlowStep(doc, {
    flowId,
    stepType: 'end',
    at: { x: 0, y: 400 },
  })!;
  const edge = addFlowEdge(doc, start, action)!;
  return { doc, flowId, start, action, end, edge };
}

const stepOf = (doc: Y.Doc, flowId: string, id: string) =>
  selectFlowCanvas(doc, flowId).steps.find((step) => step.id === id)!;
const edgeOf = (doc: Y.Doc, flowId: string) =>
  selectFlowCanvas(doc, flowId).edges[0]!;

describe('단계 속성 (FL-8)', () => {
  it('유형을 바꾸면 그 유형 기본 크기로 바뀌고 가운데는 그대로다', () => {
    const { doc, flowId, action } = setup();
    expect(setFlowStepType(doc, action, 'decision')).toBe(true);
    expect(stepOf(doc, flowId, action)).toMatchObject({
      stepType: 'decision',
      ...FLOW_STEP_SIZE.decision,
      x: -FLOW_STEP_SIZE.decision.width / 2,
      y: 200 - FLOW_STEP_SIZE.decision.height / 2,
    });
    expect(setFlowStepType(doc, crypto.randomUUID(), 'end')).toBe(false);
  });

  it('디자인 속성을 넘긴 칸만 바꾸고 null은 기본으로 돌린다. 잘못된 값은 거절한다', () => {
    const { doc, flowId, action } = setup();
    setFlowStepDesign(doc, action, {
      font: 'gowun_dodum',
      fontWeight: 700,
      fill: '#FFEEAA',
      strokeStyle: 'dashed',
    });
    setFlowStepDesign(doc, action, { fontWeight: null, opacity: 0.5 });
    expect(stepOf(doc, flowId, action).design).toEqual({
      font: 'gowun_dodum',
      fill: '#FFEEAA',
      strokeStyle: 'dashed',
      opacity: 0.5,
    });
    expect(() => setFlowStepDesign(doc, action, { fill: 'red' })).toThrow();
    expect(() => setFlowStepDesign(doc, action, { fontWeight: 650 })).toThrow();
    expect(checkDocument(doc, 'flow').ok).toBe(true);
  });

  it('디자인 속성 고치기는 ⌘Z 한 번에 돌아온다', () => {
    const { doc, flowId, action } = setup();
    const undo = new Y.UndoManager(doc.getMap('items'), {
      trackedOrigins: new Set([ORIGIN]),
    });
    setFlowStepDesign(doc, action, { fill: '#112233', opacity: 0.4 }, ORIGIN);
    undo.undo();
    expect(stepOf(doc, flowId, action).design).toEqual({});
  });
});

describe('연결선 속성 (FL-9)', () => {
  it('경로 · 꺾임을 바꾼다', () => {
    const { doc, flowId, edge } = setup();
    setFlowEdgeRoute(doc, edge, 'vertical');
    setFlowEdgeBend(doc, edge, { x: 30, y: -10 });
    expect(edgeOf(doc, flowId)).toMatchObject({
      route: 'vertical',
      bend: { x: 30, y: -10 },
    });
    expect(checkDocument(doc, 'flow').ok).toBe(true);
  });

  it('출발 · 도착을 그 흐름의 다른 단계로만 바꾼다. 같은 단계 · 다른 흐름 단계는 막는다', () => {
    const { doc, flowId, start, action, end, edge } = setup();
    expect(setFlowEdgeEnds(doc, edge, { from: start, to: end })).toBe(true);
    expect(edgeOf(doc, flowId)).toMatchObject({ from: start, to: end });

    expect(setFlowEdgeEnds(doc, edge, { from: end, to: end })).toBe(false);
    const other = addFlow(doc);
    const otherStart = selectFlowCanvas(doc, other).steps[0]!.id;
    expect(setFlowEdgeEnds(doc, edge, { from: otherStart, to: action })).toBe(
      false,
    );
    expect(edgeOf(doc, flowId)).toMatchObject({ from: start, to: end });
  });
});
