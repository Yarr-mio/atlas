import '@xyflow/react/dist/style.css';
import '@/editors/canvas/canvas.css';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Panel,
  ReactFlow,
  ReactFlowProvider,
} from '@xyflow/react';
import type { ReactNode } from 'react';
import type * as Y from 'yjs';
import {
  CANVAS_NODE_TYPE,
  FIT_VIEW_OPTIONS,
  MAX_ZOOM,
  MIN_ZOOM,
} from '@/editors/canvas/canvas-config';
import {
  CanvasRenderContext,
  type RenderCanvasNode,
} from '@/editors/canvas/canvas-render-context';
import type {
  CanvasConnection,
  CanvasEdgeView,
  CanvasToolbarProps,
} from '@/editors/canvas/canvas-types';
import { CanvasNode } from '@/editors/canvas/CanvasNode';
import { CanvasToolbar } from '@/editors/canvas/CanvasToolbar';
import { CanvasZoomControls } from '@/editors/canvas/CanvasZoomControls';
import { useCanvasFlow } from '@/editors/canvas/use-canvas-flow';

const NODE_TYPES = { [CANVAS_NODE_TYPE]: CanvasNode };
const PRO_OPTIONS = { hideAttribution: true };

export interface CanvasProps {
  /** 원본 문서. 노드 위치는 selectCanvasNodes로 읽고 setCanvasRect로 쓴다 */
  doc: Y.Doc;
  /** 노드 내용. 단순 렌더 배율(LOD_ZOOM) 아래에서는 부르지 않는다 */
  renderNode: RenderCanvasNode;
  edges?: readonly CanvasEdgeView[];
  onConnect?: (connection: CanvasConnection) => void;
  toolbar?: CanvasToolbarProps;
  /** 왼쪽 아래 개수 글자(예: "표 3 · 표 관계 2 · 행 관계 1") */
  count?: ReactNode;
  /** 문서 쓰기 트랜잭션 origin(실행 취소 L1) */
  origin?: unknown;
}

const NO_EDGES: readonly CanvasEdgeView[] = [];

function CanvasFlow({
  doc,
  edges = NO_EDGES,
  onConnect,
  toolbar,
  count,
  origin,
}: Omit<CanvasProps, 'renderNode'>) {
  const flow = useCanvasFlow({ doc, edges, onConnect, origin });

  return (
    <ReactFlow
      className="polaris-canvas"
      {...flow}
      nodeTypes={NODE_TYPES}
      connectionMode={ConnectionMode.Loose}
      minZoom={MIN_ZOOM}
      maxZoom={MAX_ZOOM}
      fitView
      fitViewOptions={FIT_VIEW_OPTIONS}
      onlyRenderVisibleElements
      panOnScroll
      selectionKeyCode={null}
      multiSelectionKeyCode={null}
      deleteKeyCode={null}
      proOptions={PRO_OPTIONS}
    >
      <Background variant={BackgroundVariant.Dots} />
      {count !== undefined && (
        <Panel
          position="bottom-left"
          className="text-body-sm text-text-tertiary"
        >
          {count}
        </Panel>
      )}
      {toolbar && <CanvasToolbar {...toolbar} />}
      <CanvasZoomControls />
    </ReactFlow>
  );
}

/**
 * 기획 캔버스 공통 틀(React Flow). 문서(Y.Doc)가 원본이고 화면은 controlled로 그린다.
 * 편집기는 노드 내용 · 선 · 도구 모음 · 개수 글자만 넘긴다
 */
export function Canvas({ renderNode, ...props }: CanvasProps) {
  return (
    <CanvasRenderContext.Provider value={renderNode}>
      <ReactFlowProvider>
        <CanvasFlow {...props} />
      </ReactFlowProvider>
    </CanvasRenderContext.Provider>
  );
}
