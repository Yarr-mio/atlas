import type { Node } from '@xyflow/react';
import type { ReactNode } from 'react';
import type { CANVAS_NODE_TYPE } from '@/editors/canvas/canvas-config';

export interface CanvasSize {
  readonly width: number;
  readonly height: number;
}

/** React Flow 노드 data. 내용은 편집기 renderNode가 id로 그린다 */
export interface CanvasNodeData extends Record<string, unknown> {
  /** 단순 상자(LOD) 크기. 저장된 크기 → 잰 크기 순 */
  readonly size: CanvasSize | undefined;
}

export type CanvasFlowNode = Node<CanvasNodeData, typeof CANVAS_NODE_TYPE>;

/** 편집기가 넘기는 선. 끝은 노드 id와 그 노드 안 연결점 id */
export interface CanvasEdgeView {
  readonly id: string;
  readonly source: string;
  readonly sourceHandle?: string;
  readonly target: string;
  readonly targetHandle?: string;
}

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
