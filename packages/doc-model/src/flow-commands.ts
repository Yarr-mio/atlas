import {
  DEFAULT_FLOW_EDGE_ROUTE,
  FlowItemType,
  FlowStepType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { type CanvasRect, setCanvasRect } from './canvas.ts';
import { deleteItem, insertItem, updateItem } from './commands.ts';
import {
  FLOW_CHILD_TYPES,
  flowChildren,
  type FlowInfo,
  FlowKey,
  liveFlowItem,
  textAt,
  typeOf,
} from './flow-structure.ts';
import { selectFlows } from './flow-selectors.ts';
import { itemsOf, ItemKey } from './structure.ts';

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Size {
  readonly width: number;
  readonly height: number;
}

/** 단계 유형별 기본 크기(캔버스 px). 만들 때 문서에 적어 모든 화면이 같은 크기로 그린다 */
export const FLOW_STEP_SIZE: Readonly<Record<FlowStepType, Size>> = {
  screen: { width: 160, height: 44 },
  action: { width: 160, height: 44 },
  decision: { width: 168, height: 88 },
  start: { width: 120, height: 40 },
  end: { width: 120, height: 40 },
  process: { width: 160, height: 44 },
  ellipse: { width: 140, height: 64 },
  io: { width: 160, height: 44 },
  document: { width: 160, height: 56 },
  database: { width: 120, height: 72 },
  manual_input: { width: 160, height: 52 },
};

/** 단계 유형 이름. 새 단계의 처음 이름이자 도구 이름이다 */
export const FLOW_STEP_LABEL: Readonly<Record<FlowStepType, string>> = {
  screen: '화면',
  action: '행동',
  decision: '분기',
  start: '시작',
  end: '종료',
  process: '시스템 처리',
  ellipse: '타원',
  io: '입출력',
  document: '문서',
  database: '데이터베이스',
  manual_input: '수동 입력',
};

export const FLOW_MEMO_SIZE: Size = { width: 160, height: 120 };

const DEFAULT_FLOW_TITLE = '흐름';
const HALF = 2;
/** 빈 흐름의 시작 단계 자리(C24: 캔버스 가운데 위쪽) */
const START_AT: Point = { x: 0, y: 0 };

/** 이 문서에 흐름이 하나라도 있었는지(지운 흐름 포함). 빈 문서 틀을 한 번만 넣으려고 본다 */
export function hasFlow(doc: Y.Doc): boolean {
  for (const item of itemsOf(doc).values()) {
    if (typeOf(item) === FlowItemType.enum.flow) {
      return true;
    }
  }
  return false;
}

/** 새 흐름 이름: "흐름 N"(N = 지금 흐름 수 + 1) */
function nextFlowTitle(doc: Y.Doc): string {
  return `${DEFAULT_FLOW_TITLE} ${selectFlows(doc).length + 1}`;
}

function insertStep(
  doc: Y.Doc,
  flowId: string,
  stepType: FlowStepType,
  center: Point,
): string {
  const id = crypto.randomUUID();
  const size = FLOW_STEP_SIZE[stepType];
  insertItem(doc, {
    id,
    fields: {
      [FlowKey.Type]: FlowItemType.enum.flow_step,
      [FlowKey.Flow]: flowId,
      [FlowKey.StepType]: stepType,
      [FlowKey.Title]: FLOW_STEP_LABEL[stepType],
    },
  });
  setCanvasRect(doc, id, {
    x: center.x - size.width / HALF,
    y: center.y - size.height / HALF,
    ...size,
  });
  return id;
}

/** 흐름을 더한다: 이름 "흐름 N"과 `시작` 단계 하나(C24). 실행 취소 한 번에 묶인다 */
export function addFlow(doc: Y.Doc, origin?: unknown): string {
  const id = crypto.randomUUID();
  doc.transact(() => {
    insertItem(doc, {
      id,
      fields: {
        [FlowKey.Type]: FlowItemType.enum.flow,
        [FlowKey.Title]: nextFlowTitle(doc),
      },
    });
    insertStep(doc, id, FlowStepType.enum.start, START_AT);
  }, origin);
  return id;
}

/** 빈 문서 틀(C24): "흐름 1"과 `시작` 단계. 서버가 처음 불러올 때 한 번 부른다. 이미 있으면 아무것도 하지 않는다 */
export function seedFlow(doc: Y.Doc, origin?: unknown): boolean {
  if (hasFlow(doc)) {
    return false;
  }
  addFlow(doc, origin);
  return true;
}

/** 흐름 정보(FL-2). 넘긴 칸만 바꾼다. 이름은 비울 수 없다 */
export function updateFlowInfo(
  doc: Y.Doc,
  flowId: string,
  info: Partial<FlowInfo>,
  origin?: unknown,
): boolean {
  if (info.title !== undefined && info.title.trim() === '') {
    throw new Error('흐름 이름은 비울 수 없다');
  }
  if (!liveFlowItem(doc, flowId, FlowItemType.enum.flow)) {
    return false;
  }
  const fields = Object.fromEntries(
    Object.entries(info).filter(([, value]) => value !== undefined),
  );
  return updateItem(doc, flowId, fields, origin);
}

/** 흐름과 그 안 단계 · 연결선 · 텍스트 · 메모를 지운다(FL-2). 실행 취소 한 번에 되살아난다 */
export function deleteFlow(
  doc: Y.Doc,
  flowId: string,
  origin?: unknown,
): boolean {
  if (!liveFlowItem(doc, flowId, FlowItemType.enum.flow)) {
    return false;
  }
  doc.transact(() => {
    for (const { id } of flowChildren(doc, flowId)) {
      deleteItem(doc, id);
    }
    deleteItem(doc, flowId);
  }, origin);
  return true;
}

export interface AddFlowStepInput {
  readonly flowId: string;
  readonly stepType: FlowStepType;
  /** 단계 가운데가 놓일 자리(캔버스 좌표) */
  readonly at: Point;
}

/** 단계를 만든다(FL-4). 다른 단계와 잇지 않는다. 흐름이 없으면 null */
export function addFlowStep(
  doc: Y.Doc,
  { flowId, stepType, at }: AddFlowStepInput,
  origin?: unknown,
): string | null {
  if (!liveFlowItem(doc, flowId, FlowItemType.enum.flow)) {
    return null;
  }
  let id = '';
  doc.transact(() => {
    id = insertStep(doc, flowId, stepType, at);
  }, origin);
  return id;
}

export interface AddFlowNoteInput {
  readonly flowId: string;
  readonly type:
    typeof FlowItemType.enum.flow_text | typeof FlowItemType.enum.flow_memo;
  /** 왼쪽 위 자리(캔버스 좌표) */
  readonly at: Point;
  readonly text?: string;
}

/** 텍스트(FL-5) · 메모를 만든다. 흐름이 없으면 null */
export function addFlowNote(
  doc: Y.Doc,
  { flowId, type, at, text = '' }: AddFlowNoteInput,
  origin?: unknown,
): string | null {
  if (!liveFlowItem(doc, flowId, FlowItemType.enum.flow)) {
    return null;
  }
  const id = crypto.randomUUID();
  const rect: CanvasRect =
    type === FlowItemType.enum.flow_memo ? { ...at, ...FLOW_MEMO_SIZE } : at;
  doc.transact(() => {
    insertItem(doc, {
      id,
      fields: {
        [FlowKey.Type]: type,
        [FlowKey.Flow]: flowId,
        [FlowKey.Text]: text,
      },
    });
    setCanvasRect(doc, id, rect);
  }, origin);
  return id;
}

/** 이름(단계) · 글(텍스트 · 메모) 칸 */
const LABEL_KEY: Partial<Record<FlowItemType, string>> = {
  flow_step: FlowKey.Title,
  flow_edge: FlowKey.Title,
  flow_text: FlowKey.Text,
  flow_memo: FlowKey.Text,
};

/** 단계 이름 · 연결선 텍스트 · 텍스트 · 메모 글을 고친다(FL-6) */
export function setFlowLabel(
  doc: Y.Doc,
  id: string,
  label: string,
  origin?: unknown,
): boolean {
  const type = FlowItemType.safeParse(itemsOf(doc).get(id)?.get(FlowKey.Type));
  const key = type.success ? LABEL_KEY[type.data] : undefined;
  return key ? updateItem(doc, id, { [key]: label }, origin) : false;
}

function liveStepFlow(doc: Y.Doc, id: string): string | undefined {
  const step = liveFlowItem(doc, id, FlowItemType.enum.flow_step);
  return step ? textAt(step, FlowKey.Flow) : undefined;
}

/** 이을 수 있는지(FL-7 · 9): 같은 흐름의 살아 있는 두 단계이고 서로 다르다 */
export function canConnectFlowSteps(
  doc: Y.Doc,
  from: string,
  to: string,
): boolean {
  const flow = liveStepFlow(doc, from);
  return from !== to && flow !== undefined && liveStepFlow(doc, to) === flow;
}

/** 연결선을 만든다(FL-7). 경로는 자동 직각. 이을 수 없으면 null */
export function addFlowEdge(
  doc: Y.Doc,
  from: string,
  to: string,
  origin?: unknown,
): string | null {
  if (!canConnectFlowSteps(doc, from, to)) {
    return null;
  }
  const id = crypto.randomUUID();
  insertItem(
    doc,
    {
      id,
      fields: {
        [FlowKey.Type]: FlowItemType.enum.flow_edge,
        [FlowKey.Flow]: liveStepFlow(doc, from) ?? '',
        [FlowKey.From]: from,
        [FlowKey.To]: to,
        [FlowKey.Title]: '',
        [FlowKey.Route]: DEFAULT_FLOW_EDGE_ROUTE,
      },
    },
    origin,
  );
  return id;
}

/** 지운 단계에 붙은 연결선 */
function edgesTouching(doc: Y.Doc, steps: ReadonlySet<string>): string[] {
  const ids: string[] = [];
  for (const [id, item] of itemsOf(doc).entries()) {
    if (
      item.get(ItemKey.Deleted) !== true &&
      typeOf(item) === FlowItemType.enum.flow_edge &&
      (steps.has(textAt(item, FlowKey.From)) ||
        steps.has(textAt(item, FlowKey.To)))
    ) {
      ids.push(id);
    }
  }
  return ids;
}

/**
 * 고른 단계 · 연결선 · 텍스트 · 메모를 지운다(FL-10 · 11). 지운 단계에 붙은 연결선도 함께 지운다.
 * 연결된 원본 화면은 다른 문서라 그대로다. 실행 취소 한 번에 되살아난다. 지운 항목 수를 돌려준다
 */
export function deleteFlowItems(
  doc: Y.Doc,
  ids: readonly string[],
  origin?: unknown,
): number {
  const items = itemsOf(doc);
  const targets = new Set<string>();
  const steps = new Set<string>();
  for (const id of ids) {
    const item = items.get(id);
    if (
      item === undefined ||
      item.get(ItemKey.Deleted) === true ||
      !FLOW_CHILD_TYPES.has(typeOf(item))
    ) {
      continue;
    }
    targets.add(id);
    if (typeOf(item) === FlowItemType.enum.flow_step) {
      steps.add(id);
    }
  }
  const all = new Set([...targets, ...edgesTouching(doc, steps)]);
  if (all.size === 0) {
    return 0;
  }
  doc.transact(() => {
    for (const id of all) {
      deleteItem(doc, id);
    }
  }, origin);
  return all.size;
}
