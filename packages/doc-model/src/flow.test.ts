import { FlowItemType, FlowStepType } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  addFlow,
  addFlowEdge,
  addFlowNote,
  addFlowStep,
  canConnectFlowSteps,
  deleteFlow,
  deleteFlowItems,
  FLOW_STEP_SIZE,
  seedFlow,
  setFlowLabel,
  updateFlowInfo,
} from './flow-commands.ts';
import {
  flowLetter,
  selectFlowCanvas,
  selectFlowNodes,
  selectFlows,
} from './flow-selectors.ts';
import { checkDocument } from './json.ts';
import { newDoc } from './policy-test-fixture.ts';
import { projectDocument } from './projection.ts';

const ORIGIN = {};

function seeded() {
  const doc = newDoc();
  seedFlow(doc);
  const [flow] = selectFlows(doc);
  if (!flow) {
    throw new Error('흐름이 없다');
  }
  return { doc, flowId: flow.id };
}

function step(doc: Y.Doc, flowId: string, stepType: FlowStepType, y = 100) {
  const id = addFlowStep(doc, { flowId, stepType, at: { x: 0, y } });
  if (!id) {
    throw new Error('단계를 만들지 못했다');
  }
  return id;
}

function undoManager(doc: Y.Doc) {
  return new Y.UndoManager(doc.getMap('items'), {
    trackedOrigins: new Set([ORIGIN]),
  });
}

describe('흐름 (FL-1 · FL-2 · C24)', () => {
  it('빈 문서는 "A · 흐름 1"과 시작 단계 하나다. 다시 불러도 그대로다', () => {
    const { doc, flowId } = seeded();
    expect(selectFlows(doc)).toEqual([
      {
        id: flowId,
        letter: 'A',
        title: '흐름 1',
        purpose: '',
        role: '',
        startCondition: '',
      },
    ]);
    const { steps, edges } = selectFlowCanvas(doc, flowId);
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({
      stepType: 'start',
      title: '시작',
      ...FLOW_STEP_SIZE.start,
    });
    expect(edges).toEqual([]);
    expect(seedFlow(doc)).toBe(false);
    expect(selectFlows(doc)).toHaveLength(1);
    expect(checkDocument(doc, 'flow').ok).toBe(true);
  });

  it('새 흐름은 다음 글자 · "흐름 N"과 자기 시작 단계를 가진다', () => {
    const { doc, flowId } = seeded();
    const second = addFlow(doc);
    expect(selectFlows(doc).map((f) => `${f.letter} · ${f.title}`)).toEqual([
      'A · 흐름 1',
      'B · 흐름 2',
    ]);
    expect(selectFlowCanvas(doc, second).steps).toHaveLength(1);
    expect(selectFlowNodes(doc, flowId)).toHaveLength(1);
    expect(selectFlowNodes(doc, second)).toHaveLength(1);
  });

  it('흐름 정보를 고치고, 이름은 비울 수 없다', () => {
    const { doc, flowId } = seeded();
    updateFlowInfo(doc, flowId, {
      title: '공고 저장',
      purpose: '관심 공고를 모은다',
      role: '구직자',
      startCondition: '로그인',
    });
    expect(selectFlows(doc)[0]).toMatchObject({
      title: '공고 저장',
      purpose: '관심 공고를 모은다',
      role: '구직자',
      startCondition: '로그인',
    });
    expect(() => updateFlowInfo(doc, flowId, { title: '  ' })).toThrow();
  });

  it('흐름 삭제는 그 안 단계 · 연결선 · 텍스트를 함께 지우고 ⌘Z 한 번에 돌아온다', () => {
    const { doc, flowId } = seeded();
    const other = addFlow(doc);
    const [start] = selectFlowCanvas(doc, flowId).steps;
    const action = step(doc, flowId, 'action');
    addFlowEdge(doc, start!.id, action);
    addFlowNote(doc, {
      flowId,
      type: FlowItemType.enum.flow_text,
      at: { x: 0, y: 0 },
      text: '설명',
    });
    const undo = undoManager(doc);

    expect(deleteFlow(doc, flowId, ORIGIN)).toBe(true);
    expect(selectFlows(doc).map((f) => f.id)).toEqual([other]);
    expect(selectFlowNodes(doc, flowId)).toEqual([]);
    expect(selectFlowCanvas(doc, flowId).edges).toEqual([]);
    expect(selectFlows(doc)[0]!.letter).toBe('A');

    undo.undo();
    const restored = selectFlowCanvas(doc, flowId);
    expect(restored.steps).toHaveLength(2);
    expect(restored.edges).toHaveLength(1);
    expect(restored.notes).toHaveLength(1);
  });

  it('flowLetter는 Z 뒤에 AA로 이어진다', () => {
    expect([0, 25, 26, 27, 701, 702].map(flowLetter)).toEqual([
      'A',
      'Z',
      'AA',
      'AB',
      'ZZ',
      'AAA',
    ]);
  });
});

describe('단계 · 연결선 · 텍스트 (FL-4~7)', () => {
  it('단계는 가운데가 넘긴 자리에 오고 유형별 크기 · 이름을 가진다. 시작과 잇지 않는다', () => {
    const { doc, flowId } = seeded();
    const id = step(doc, flowId, 'decision', 300);
    const view = selectFlowCanvas(doc, flowId).steps.find((s) => s.id === id);
    expect(view).toMatchObject({
      stepType: 'decision',
      title: '분기',
      x: -FLOW_STEP_SIZE.decision.width / 2,
      y: 300 - FLOW_STEP_SIZE.decision.height / 2,
    });
    expect(selectFlowCanvas(doc, flowId).edges).toEqual([]);
    expect(
      addFlowStep(doc, {
        flowId: crypto.randomUUID(),
        stepType: 'action',
        at: { x: 0, y: 0 },
      }),
    ).toBeNull();
  });

  it('단계 이름 · 텍스트 글을 고친다', () => {
    const { doc, flowId } = seeded();
    const id = step(doc, flowId, 'action');
    const text = addFlowNote(doc, {
      flowId,
      type: FlowItemType.enum.flow_text,
      at: { x: 5, y: 6 },
      text: '안',
    })!;
    setFlowLabel(doc, id, '공고 목록\n보기');
    setFlowLabel(doc, text, '안내 글');
    const canvas = selectFlowCanvas(doc, flowId);
    expect(canvas.steps.find((s) => s.id === id)?.title).toBe(
      '공고 목록\n보기',
    );
    expect(canvas.notes).toEqual([
      { id: text, type: FlowItemType.enum.flow_text, text: '안내 글' },
    ]);
    expect(setFlowLabel(doc, flowId, '흐름은 아니다')).toBe(false);
  });

  it('같은 흐름의 다른 두 단계만 잇는다. 기본 경로는 자동 직각', () => {
    const { doc, flowId } = seeded();
    const [start] = selectFlowCanvas(doc, flowId).steps;
    const action = step(doc, flowId, 'action');
    const other = addFlow(doc);
    const [otherStart] = selectFlowCanvas(doc, other).steps;

    expect(canConnectFlowSteps(doc, start!.id, start!.id)).toBe(false);
    expect(addFlowEdge(doc, start!.id, otherStart!.id)).toBeNull();
    const edge = addFlowEdge(doc, start!.id, action);
    expect(selectFlowCanvas(doc, flowId).edges).toEqual([
      { id: edge, from: start!.id, to: action, title: '', route: 'orthogonal' },
    ]);
    setFlowLabel(doc, edge!, '예');
    expect(selectFlowCanvas(doc, flowId).edges[0]!.title).toBe('예');
    expect(checkDocument(doc, 'flow').ok).toBe(true);
  });
});

describe('선택 삭제 (FL-10 · FL-11)', () => {
  it('단계를 지우면 붙은 연결선도 지우고 ⌘Z 한 번에 함께 돌아온다', () => {
    const { doc, flowId } = seeded();
    const [start] = selectFlowCanvas(doc, flowId).steps;
    const action = step(doc, flowId, 'action');
    const end = step(doc, flowId, 'end', 200);
    addFlowEdge(doc, start!.id, action);
    const kept = addFlowEdge(doc, start!.id, end);
    const undo = undoManager(doc);

    expect(deleteFlowItems(doc, [action, crypto.randomUUID()], ORIGIN)).toBe(2);
    const after = selectFlowCanvas(doc, flowId);
    expect(after.steps.map((s) => s.id)).toEqual([start!.id, end]);
    expect(after.edges.map((e) => e.id)).toEqual([kept]);

    undo.undo();
    expect(selectFlowCanvas(doc, flowId).edges).toHaveLength(2);
    expect(deleteFlowItems(doc, [flowId])).toBe(0);
  });
});

describe('투영 (저장 노트 "문서 타입별 데이터 위치")', () => {
  it('단계만 anchor다. 이름 = 단계 이름, 연결선 · 텍스트 · 흐름은 투영하지 않는다', () => {
    const { doc, flowId } = seeded();
    const [start] = selectFlowCanvas(doc, flowId).steps;
    const action = step(doc, flowId, 'action');
    addFlowEdge(doc, start!.id, action);
    addFlowNote(doc, {
      flowId,
      type: FlowItemType.enum.flow_memo,
      at: { x: 0, y: 0 },
    });
    deleteFlowItems(doc, [action]);
    const check = checkDocument(doc, 'flow');
    if (!check.ok) {
      throw new Error(check.paths.join());
    }
    const { anchors, links } = projectDocument(check.content, 'flow');
    expect(
      anchors.map(({ itemKey, kind, label, code, deleted }) => ({
        itemKey,
        kind,
        label,
        code,
        deleted,
      })),
    ).toEqual([
      {
        itemKey: start!.id,
        kind: 'flow_step',
        label: '시작',
        code: null,
        deleted: false,
      },
      {
        itemKey: action,
        kind: 'flow_step',
        label: '행동',
        code: null,
        deleted: true,
      },
    ]);
    expect(links).toEqual([]);
  });

  it('위치 · 크기 · 디자인 속성은 내용이 아니라 content를 바꾸지 않는다', () => {
    const { doc, flowId } = seeded();
    const contentOf = () => {
      const check = checkDocument(doc, 'flow');
      if (!check.ok) {
        throw new Error(check.paths.join());
      }
      return projectDocument(check.content, 'flow').anchors[0]!.content;
    };
    const before = contentOf();
    const [start] = selectFlowCanvas(doc, flowId).steps;
    doc.transact(() => {
      const item = doc.getMap<Y.Map<unknown>>('items').get(start!.id)!;
      item.set('x', 500);
      item.set('fill', '#FFEEAA');
    });
    expect(contentOf()).toBe(before);
    setFlowLabel(doc, start!.id, '진입');
    expect(contentOf()).not.toBe(before);
  });
});
