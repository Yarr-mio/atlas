import type { Edge, Node } from '@xyflow/react';
import type { ReactNode } from 'react';
import type {
  CANVAS_EDGE_TYPE,
  CANVAS_NODE_TYPE,
  CANVAS_STEP_EDGE_TYPE,
} from '@/editors/canvas/lib/canvas-config';

export interface CanvasSize {
  readonly width: number;
  readonly height: number;
}

/** React Flow 노드 data. 내용은 편집기 renderNode가 id로 그린다 */
export interface CanvasNodeData extends Record<string, unknown> {
  /** 단순 상자(LOD) 크기. 저장된 크기 → 잰 크기 순 */
  readonly size: CanvasSize | undefined;
  /** 이 노드에 선이 붙은 연결점 id. 단순 상자도 이 연결점을 둬서 축소 배율에서 선이 보인다 */
  readonly handles: readonly string[];
}

export type CanvasFlowNode = Node<CanvasNodeData, typeof CANVAS_NODE_TYPE>;

export interface CanvasPoint {
  readonly x: number;
  readonly y: number;
}

/** 사용자가 선 위에서 바꾼 것(POL-15). 편집기가 doc-model 명령으로 저장한다 */
export interface CanvasEdgePatch {
  /** 선 이름(더블클릭해 고침) */
  readonly label?: string;
  /** 가운데 손잡이(◆)를 기본 곡선 가운데에서 옮긴 거리(캔버스 px) */
  readonly bend?: CanvasPoint;
  /** 이름 위치: 선 위 비율 0~1 */
  readonly labelAt?: number;
}

/** 노드 양옆 연결점 한 쌍(예: 표 머리). 선은 상대 노드를 향한 쪽을 쓴다 */
export interface CanvasSideHandles {
  readonly left: string;
  readonly right: string;
}

/** 선 끝 연결점: 연결점 하나 또는 양옆 한 쌍 */
export type CanvasEdgeHandle = string | CanvasSideHandles;

/** 선 모양: 곡선(기본, 손잡이로 휜다) · 직각(꺾인 선, 가운데를 끌어 꺾임을 옮긴다) · 부드러운 선(손잡이 없는 곡선) */
export const CanvasEdgeRoute = {
  Curve: 'curve',
  Step: 'step',
  Smooth: 'smooth',
} as const;
export type CanvasEdgeRoute =
  (typeof CanvasEdgeRoute)[keyof typeof CanvasEdgeRoute];

/** 편집기가 넘기는 선(CanvasEdgeOptions.edges). 끝은 노드 id와 그 노드 안 연결점 id. [ ]는 쓰는 편집기 */
export interface CanvasEdgeView {
  readonly id: string;
  readonly source: string;
  /** 양옆 한 쌍(CanvasSideHandles)은 [정책] */
  readonly sourceHandle?: CanvasEdgeHandle;
  readonly target: string;
  readonly targetHandle?: CanvasEdgeHandle;
  /** [IA · 정책 · 흐름] */
  readonly label?: string;
  /** [정책 · 흐름] */
  readonly bend?: CanvasPoint;
  /** [정책] */
  readonly labelAt?: number;
  /** 없으면 곡선. 직각 · 부드러운 선은 [흐름] */
  readonly route?: CanvasEdgeRoute;
  /** 양 끝 모두 화살표(양방향, IA-8) [IA] */
  readonly bothWays?: boolean;
}

export interface CanvasEdgeData extends Record<string, unknown> {
  readonly label: string;
  readonly bend: CanvasPoint | undefined;
  readonly labelAt: number | undefined;
  readonly route: CanvasEdgeRoute;
}

export type CanvasFlowEdge = Edge<
  CanvasEdgeData,
  typeof CANVAS_EDGE_TYPE | typeof CANVAS_STEP_EDGE_TYPE
>;

/** 캔버스 드래그 도구: 선택(빈 곳 끌기 = 범위 선택) · 손(끌기 = 화면 이동, 노드를 옮기지 않음) */
export const CanvasPointerTool = {
  Select: 'select',
  Hand: 'hand',
  /** 편집기가 왼쪽 버튼 포인터를 직접 처리한다(고르기 · 끌기 · 범위 선택). 캔버스는 가운데 버튼 · 휠 화면 이동만 [디자인] */
  Manual: 'manual',
} as const;
export type CanvasPointerTool =
  (typeof CanvasPointerTool)[keyof typeof CanvasPointerTool];

/** 사용자가 두 연결점을 이은 결과. 선을 만들지는 편집기가 doc-model 명령으로 정한다 */
export interface CanvasConnection {
  readonly source: string;
  readonly sourceHandle: string | null;
  readonly target: string;
  readonly targetHandle: string | null;
}

/** 도구 모음 보조 동작: 36×36 Ghost 아이콘 버튼 + hover 툴팁(DS-9) */
export interface CanvasAction {
  readonly label: string;
  readonly icon: ReactNode;
  readonly onClick: () => void;
  /** 자리만 두고 꺼 둔 동작(뒤 웨이브가 켠다) */
  readonly disabled?: boolean;
  /** 켜고 끄는 동작이 켜져 있는지(예: 관계 연결 중) */
  readonly pressed?: boolean;
}

/** 도구 모음 만들기 동작: 하나뿐인 Primary 글자 버튼(DS-9) */
export interface CanvasCreateAction {
  readonly label: string;
  readonly icon?: ReactNode;
  readonly onClick: () => void;
}

export interface CanvasToolbarProps {
  readonly actions: readonly CanvasAction[];
  readonly create?: CanvasCreateAction;
}
