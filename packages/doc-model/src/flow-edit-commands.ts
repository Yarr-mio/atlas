import {
  type FlowEdgeRoute,
  FlowItemType,
  FlowStepDesign,
  type FlowStepDesignKey,
  type FlowStepType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { setCanvasRect } from './canvas.ts';
import { updateItem } from './commands.ts';
import { canConnectFlowSteps, FLOW_STEP_SIZE } from './flow-commands.ts';
import {
  type FlowEdgeBend,
  FlowKey,
  liveFlowItem,
  textAt,
} from './flow-structure.ts';
import { ItemKey, type ItemMap } from './structure.ts';

const HALF = 2;

const numberAt = (item: ItemMap, key: string): number => {
  const value = item.get(key);
  return typeof value === 'number' ? value : 0;
};

/**
 * 단계 유형을 바꾼다(FL-8). 도형이 달라 그 유형의 기본 크기로 바꾸고 가운데는 그대로 둔다.
 * 실행 취소 한 번에 묶인다. 없는 단계면 false
 */
export function setFlowStepType(
  doc: Y.Doc,
  id: string,
  stepType: FlowStepType,
  origin?: unknown,
): boolean {
  const step = liveFlowItem(doc, id, FlowItemType.enum.flow_step);
  if (!step) {
    return false;
  }
  const size = FLOW_STEP_SIZE[stepType];
  const centerX =
    numberAt(step, ItemKey.X) + numberAt(step, ItemKey.Width) / HALF;
  const centerY =
    numberAt(step, ItemKey.Y) + numberAt(step, ItemKey.Height) / HALF;
  doc.transact(() => {
    updateItem(doc, id, { [FlowKey.StepType]: stepType });
    setCanvasRect(doc, id, {
      x: centerX - size.width / HALF,
      y: centerY - size.height / HALF,
      ...size,
    });
  }, origin);
  return true;
}

/** 디자인 속성 고치기. null은 그 칸을 지워 기본 모양으로 돌린다 */
export type FlowStepDesignPatch = {
  readonly [K in FlowStepDesignKey]?: FlowStepDesign[K] | null;
};

/** 단계 디자인 속성(FL-8 접힌 절). 넘긴 칸만 바꾸고, 모양에 맞지 않는 값이면 던진다 */
export function setFlowStepDesign(
  doc: Y.Doc,
  id: string,
  patch: FlowStepDesignPatch,
  origin?: unknown,
): boolean {
  const entries = Object.entries(patch).filter(
    ([, value]) => value !== undefined,
  );
  const values = Object.fromEntries(
    entries.filter(([, value]) => value !== null),
  );
  if (!FlowStepDesign.partial().safeParse(values).success) {
    throw new Error('단계 디자인 속성 값이 맞지 않는다');
  }
  const step = liveFlowItem(doc, id, FlowItemType.enum.flow_step);
  if (!step) {
    return false;
  }
  doc.transact(() => {
    for (const [key, value] of entries) {
      if (value === null) {
        step.delete(key);
      } else {
        step.set(key, value);
      }
    }
  }, origin);
  return true;
}

function liveEdge(doc: Y.Doc, id: string) {
  return liveFlowItem(doc, id, FlowItemType.enum.flow_edge);
}

/** 연결선 경로(FL-9): 자동 직각 · 가로 우선 · 세로 우선 · 부드러운 선 */
export function setFlowEdgeRoute(
  doc: Y.Doc,
  id: string,
  route: FlowEdgeRoute,
  origin?: unknown,
): boolean {
  return liveEdge(doc, id)
    ? updateItem(doc, id, { [FlowKey.Route]: route }, origin)
    : false;
}

export interface FlowEdgeEnds {
  readonly from: string;
  readonly to: string;
}

/** 출발 · 도착 단계를 바꾼다(FL-9 · 끝점 끌기). 그 흐름의 다른 두 단계가 아니면 false로 제자리 */
export function setFlowEdgeEnds(
  doc: Y.Doc,
  id: string,
  { from, to }: FlowEdgeEnds,
  origin?: unknown,
): boolean {
  const edge = liveEdge(doc, id);
  const fromStep = liveFlowItem(doc, from, FlowItemType.enum.flow_step);
  if (
    !edge ||
    !fromStep ||
    textAt(fromStep, FlowKey.Flow) !== textAt(edge, FlowKey.Flow) ||
    !canConnectFlowSteps(doc, from, to)
  ) {
    return false;
  }
  return updateItem(
    doc,
    id,
    { [FlowKey.From]: from, [FlowKey.To]: to },
    origin,
  );
}

/** 직각 선의 가운데 꺾임을 옮긴다(FL-9 선 끌기). 거리는 기본 자리에서 옮긴 캔버스 px */
export function setFlowEdgeBend(
  doc: Y.Doc,
  id: string,
  bend: FlowEdgeBend,
  origin?: unknown,
): boolean {
  if (!Number.isFinite(bend.x) || !Number.isFinite(bend.y)) {
    throw new Error('꺾임 거리는 숫자여야 한다');
  }
  return liveEdge(doc, id)
    ? updateItem(
        doc,
        id,
        { [FlowKey.BendX]: bend.x, [FlowKey.BendY]: bend.y },
        origin,
      )
    : false;
}
