import {
  type FlowEdgeRoute,
  FlowItemType,
  type FlowStepDesign,
  type FlowStepType,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { liveItem } from './commands.ts';
import { itemsOf, ItemKey, type ItemMap } from './structure.ts';

/** 흐름 항목 칸 이름(@polaris/schema Flow*Item과 같다) */
export const FlowKey = {
  Type: 'type',
  Flow: 'flow',
  Title: 'title',
  Purpose: 'purpose',
  Role: 'role',
  StartCondition: 'startCondition',
  StepType: 'stepType',
  From: 'from',
  To: 'to',
  Route: 'route',
  BendX: 'bendX',
  BendY: 'bendY',
  Text: 'text',
} as const;

/** 흐름 정보(FL-2) 칸 */
export interface FlowInfo {
  readonly title: string;
  readonly purpose: string;
  readonly role: string;
  readonly startCondition: string;
}

export interface FlowView extends FlowInfo {
  readonly id: string;
  /** 문서 안 순서 글자(A · B … Z · AA …) */
  readonly letter: string;
}

export interface FlowStepView {
  readonly id: string;
  readonly stepType: FlowStepType;
  readonly title: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** 디자인 속성(FL-8). 고친 칸만 있다 */
  readonly design: FlowStepDesign;
}

/** 직각 선 가운데 꺾임을 옮긴 거리(캔버스 px) */
export interface FlowEdgeBend {
  readonly x: number;
  readonly y: number;
}

export interface FlowEdgeView {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly title: string;
  readonly route: FlowEdgeRoute;
  readonly bend?: FlowEdgeBend;
}

/** 텍스트 · 메모 */
export interface FlowNoteView {
  readonly id: string;
  readonly type:
    typeof FlowItemType.enum.flow_text | typeof FlowItemType.enum.flow_memo;
  readonly text: string;
  /** 메모만: 쪽지 크기 */
  readonly width?: number;
  readonly height?: number;
}

/** 흐름 하나의 캔버스 내용 */
export interface FlowCanvasView {
  readonly steps: readonly FlowStepView[];
  readonly edges: readonly FlowEdgeView[];
  readonly notes: readonly FlowNoteView[];
}

/** 흐름 안에 놓이는 항목(흐름 칸을 가진 것) */
export const FLOW_CHILD_TYPES: ReadonlySet<unknown> = new Set([
  FlowItemType.enum.flow_step,
  FlowItemType.enum.flow_edge,
  FlowItemType.enum.flow_text,
  FlowItemType.enum.flow_memo,
]);

export function typeOf(item: ItemMap): unknown {
  return item.get(FlowKey.Type);
}

export function textAt(item: ItemMap, key: string): string {
  const value = item.get(key);
  return typeof value === 'string' ? value : '';
}

export function liveFlowItem(
  doc: Y.Doc,
  id: string,
  type: FlowItemType,
): ItemMap | undefined {
  const item = liveItem(doc, id);
  return item && typeOf(item) === type ? item : undefined;
}

export interface FlowEntry {
  readonly id: string;
  readonly item: ItemMap;
}

/** 흐름 하나에 딸린 살아 있는 항목 */
export function flowChildren(doc: Y.Doc, flowId: string): FlowEntry[] {
  const entries: FlowEntry[] = [];
  for (const [id, item] of itemsOf(doc).entries()) {
    if (
      item.get(ItemKey.Deleted) !== true &&
      FLOW_CHILD_TYPES.has(typeOf(item)) &&
      item.get(FlowKey.Flow) === flowId
    ) {
      entries.push({ id, item });
    }
  }
  return entries;
}
