import {
  DEFAULT_FLOW_EDGE_ROUTE,
  FLOW_STEP_DESIGN_KEYS,
  FlowEdgeRoute,
  FlowItemType,
  FlowStepDesign,
  FlowStepType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { type CanvasNodeView, selectCanvasNodes } from './canvas.ts';
import {
  type FlowCanvasView,
  type FlowEdgeView,
  type FlowEntry,
  flowChildren,
  FlowKey,
  type FlowNoteView,
  type FlowStepView,
  type FlowView,
  typeOf,
} from './flow-structure.ts';
import {
  byPos,
  isLive,
  ItemKey,
  type ItemMap,
  itemsOf,
  numberAt,
  type Positioned,
  textAt,
} from './structure.ts';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** 0 → A, 25 → Z, 26 → AA(스프레드시트 열 이름과 같다) */
export function flowLetter(index: number): string {
  let rest = index;
  let letter = '';
  do {
    letter = `${ALPHABET[rest % ALPHABET.length]}${letter}`;
    rest = Math.floor(rest / ALPHABET.length) - 1;
  } while (rest >= 0);
  return letter;
}

const posOf = (item: ItemMap): string => textAt(item, ItemKey.Pos);

/** 흐름 이름 "A · 공고 저장"(FL-1 드롭다운 · 스토리보드 기능 필터) */
export const flowLabel = (flow: Pick<FlowView, 'letter' | 'title'>): string =>
  `${flow.letter} · ${flow.title}`;

/** 흐름 안 항목(단계 · 연결선 · 텍스트 · 메모)이 든 흐름. 없거나 지웠으면 null(연결 따라가기, TR-2) */
export function selectFlowOf(doc: Y.Doc, itemId: string): string | null {
  const item = itemsOf(doc).get(itemId);
  const flow = item && isLive(item) ? item.get(FlowKey.Flow) : null;
  return typeof flow === 'string' ? flow : null;
}

/** 문서 안 흐름을 순서대로(FL-1 드롭다운) */
export function selectFlows(doc: Y.Doc): FlowView[] {
  const flows: (Positioned & { item: ItemMap })[] = [];
  for (const [id, item] of itemsOf(doc).entries()) {
    if (isLive(item) && typeOf(item) === FlowItemType.enum.flow) {
      flows.push({ id, pos: posOf(item), item });
    }
  }
  return flows.sort(byPos).map(({ id, item }, index) => ({
    id,
    letter: flowLetter(index),
    title: textAt(item, FlowKey.Title),
    purpose: textAt(item, FlowKey.Purpose),
    role: textAt(item, FlowKey.Role),
    startCondition: textAt(item, FlowKey.StartCondition),
  }));
}

/** 단계 디자인 속성: 칸마다 검사해 맞는 값만 */
function designOf(item: ItemMap): FlowStepDesign {
  const parsed = FlowStepDesign.safeParse(
    Object.fromEntries(
      FLOW_STEP_DESIGN_KEYS.flatMap((key) => {
        const value = item.get(key);
        const field = FlowStepDesign.shape[key].safeParse(value);
        return value !== undefined && field.success ? [[key, value]] : [];
      }),
    ),
  );
  return parsed.success ? parsed.data : {};
}

function bendOf(item: ItemMap): FlowEdgeView['bend'] {
  const x = item.get(FlowKey.BendX);
  const y = item.get(FlowKey.BendY);
  return typeof x === 'number' && typeof y === 'number' ? { x, y } : undefined;
}

function toStep({ id, item }: FlowEntry): FlowStepView | undefined {
  const stepType = FlowStepType.safeParse(item.get(FlowKey.StepType));
  if (!stepType.success) {
    return undefined;
  }
  return {
    id,
    stepType: stepType.data,
    title: textAt(item, FlowKey.Title),
    x: numberAt(item, ItemKey.X, 0),
    y: numberAt(item, ItemKey.Y, 0),
    width: numberAt(item, ItemKey.Width, 0),
    height: numberAt(item, ItemKey.Height, 0),
    design: designOf(item),
  };
}

function toEdge(
  { id, item }: FlowEntry,
  steps: ReadonlySet<string>,
): FlowEdgeView | undefined {
  const from = textAt(item, FlowKey.From);
  const to = textAt(item, FlowKey.To);
  if (!steps.has(from) || !steps.has(to)) {
    return undefined;
  }
  const route = FlowEdgeRoute.safeParse(item.get(FlowKey.Route));
  const bend = bendOf(item);
  return {
    id,
    from,
    to,
    title: textAt(item, FlowKey.Title),
    route: route.success ? route.data : DEFAULT_FLOW_EDGE_ROUTE,
    ...(bend ? { bend } : {}),
  };
}

function toNote({ id, item }: FlowEntry): FlowNoteView | undefined {
  const type = typeOf(item);
  if (type === FlowItemType.enum.flow_text) {
    return { id, type, text: textAt(item, FlowKey.Text) };
  }
  if (type === FlowItemType.enum.flow_memo) {
    return {
      id,
      type,
      text: textAt(item, FlowKey.Text),
      width: numberAt(item, ItemKey.Width, 0),
      height: numberAt(item, ItemKey.Height, 0),
    };
  }
  return undefined;
}

function sorted(entries: readonly FlowEntry[]): FlowEntry[] {
  return entries
    .map((entry) => ({ ...entry, pos: posOf(entry.item) }))
    .sort(byPos);
}

const defined = <T>(value: T | undefined): value is T => value !== undefined;

/** 흐름 하나의 단계 · 연결선(두 끝 단계가 살아 있는 것) · 텍스트 · 메모 */
export function selectFlowCanvas(doc: Y.Doc, flowId: string): FlowCanvasView {
  const children = sorted(flowChildren(doc, flowId));
  const ofType = (type: FlowItemType) =>
    children.filter((entry) => typeOf(entry.item) === type);
  const steps = ofType(FlowItemType.enum.flow_step).map(toStep).filter(defined);
  const stepIds = new Set(steps.map((step) => step.id));
  return {
    steps,
    edges: ofType(FlowItemType.enum.flow_edge)
      .map((entry) => toEdge(entry, stepIds))
      .filter(defined),
    notes: children.map(toNote).filter(defined),
  };
}

/** 흐름 하나의 캔버스 노드(단계 · 텍스트 · 메모)를 그리는 순서로 */
export function selectFlowNodes(doc: Y.Doc, flowId: string): CanvasNodeView[] {
  const items = itemsOf(doc);
  return selectCanvasNodes(doc).filter(
    ({ id }) => items.get(id)?.get(FlowKey.Flow) === flowId,
  );
}
