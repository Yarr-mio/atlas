import '@xyflow/react/dist/style.css';
import '@/editors/canvas/components/canvas.css';
import {
  Background,
  BackgroundVariant,
  type Connection,
  ConnectionMode,
  type Edge,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import type { CanvasNodeView } from '@polaris/doc-model';
import {
  type MouseEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useMemo,
} from 'react';
import type * as Y from 'yjs';
import {
  CANVAS_EDGE_TYPE,
  CANVAS_NODE_TYPE,
  CANVAS_STEP_EDGE_TYPE,
  FIT_VIEW_OPTIONS,
  MAX_ZOOM,
  MIN_ZOOM,
} from '@/editors/canvas/lib/canvas-config';
import {
  CanvasRenderContext,
  type RenderCanvasNode,
} from '@/editors/canvas/hooks/canvas-render-context';
import {
  type CanvasEdgeActions,
  CanvasEdgeContext,
} from '@/editors/canvas/hooks/canvas-edge-context';
import {
  type CanvasConnection,
  type CanvasEdgePatch,
  type CanvasEdgeView,
  type CanvasPoint,
  CanvasPointerTool,
  type CanvasToolbarProps,
} from '@/editors/canvas/lib/canvas-types';
import { CanvasEdge } from '@/editors/canvas/components/CanvasEdge';
import { CanvasNode } from '@/editors/canvas/components/CanvasNode';
import { CanvasStepEdge } from '@/editors/canvas/components/CanvasStepEdge';
import { CanvasToolbar } from '@/editors/canvas/components/CanvasToolbar';
import { CanvasZoomControls } from '@/editors/canvas/components/CanvasZoomControls';
import { useCanvasFlow } from '@/editors/canvas/hooks/use-canvas-flow';
import { useKeepSelectionVisible } from '@/editors/canvas/hooks/use-keep-selection-visible';
import {
  type CanvasView,
  useCanvasView,
} from '@/editors/canvas/hooks/use-canvas-view';

const NODE_TYPES = { [CANVAS_NODE_TYPE]: CanvasNode };
const EDGE_TYPES = {
  [CANVAS_EDGE_TYPE]: CanvasEdge,
  [CANVAS_STEP_EDGE_TYPE]: CanvasStepEdge,
};
const PRO_OPTIONS = { hideAttribution: true };
const DELETE_KEYS = ['Delete', 'Backspace'];
/** 선택 도구에서 Shift를 누른 채 누르거나 범위를 그리면 앞 선택에 더한다(FL-10) */
const ADD_SELECTION_KEY = 'Shift';
/** 손 도구가 아니어도 가운데 버튼 끌기로는 화면을 옮긴다 */
const MIDDLE_BUTTON = 1;

export interface CanvasProps {
  /** 원본 문서. 노드 위치는 selectCanvasNodes로 읽고 setCanvasRect로 쓴다 */
  doc: Y.Doc;
  /** 노드 내용. 단순 렌더 배율(LOD_ZOOM) 아래에서는 부르지 않는다 */
  renderNode: RenderCanvasNode;
  /** 자동 배치 편집기(IA)가 계산한 노드 자리 · 크기. 주면 문서 위치 대신 쓰고 끌어 옮길 수 없다 */
  nodes?: readonly CanvasNodeView[];
  edges?: readonly CanvasEdgeView[];
  onConnect?: (connection: CanvasConnection) => void;
  /** 끄는 동안 놓을 수 있는 연결점인지. 막힌 곳에는 놓아도 onConnect가 불리지 않는다 */
  isValidConnection?: (connection: CanvasConnection) => boolean;
  /** 선 이름 · 곡선 · 이름 위치를 바꿨다(POL-15). 없으면 선을 고칠 수 없다 */
  onEdgeChange?: (edgeId: string, patch: CanvasEdgePatch) => void;
  /** 고른 선의 끝을 다른 연결점에 놓았다 */
  onReconnect?: (edgeId: string, connection: CanvasConnection) => void;
  /** 고른 선을 Delete · Backspace로 지운다 */
  onDeleteEdge?: (edgeId: string) => void;
  /** 편집기가 선택을 쥘 때(오른쪽 패널). 둘 다 넘기거나 둘 다 뺀다 */
  selectedId?: string | null;
  onSelectionChange?: (id: string | null) => void;
  /** 여러 개를 고르는 편집기(범위 선택 · Shift 더하기). 넘기면 selectedId 대신 쓴다 */
  selectedIds?: ReadonlySet<string>;
  onSelectedIdsChange?: (ids: ReadonlySet<string>) => void;
  /** 드래그 도구. 없으면 끌기 = 화면 이동이고 노드를 옮길 수 있다 */
  pointerTool?: CanvasPointerTool;
  /** 빈 곳을 눌렀다(캔버스 좌표). 끌기는 부르지 않는다 */
  onPaneClick?: (at: CanvasPoint) => void;
  /** 그릴 노드. 기본은 위치가 있는 모든 항목(예: 고른 흐름의 노드만) */
  selectNodes?: (doc: Y.Doc) => CanvasNodeView[];
  /** 캔버스 위에 떠 있는 편집기 막대(React Flow Panel). 가장자리 여백이 도구 모음과 같다 */
  panels?: ReactNode;
  /** 캔버스 크기가 바뀌어(오른쪽 패널이 열림) 하나만 고른 노드 · 선이 가려지면 화면을 옮겨 보여 준다 */
  keepSelectionVisible?: boolean;
  /** React Flow 안에서 그릴 편집기 화면(예: 오른쪽 패널). useCanvasFocus를 쓸 수 있다 */
  children?: ReactNode;
  toolbar?: CanvasToolbarProps;
  /** 왼쪽 아래 개수 글자(예: "표 3 · 표 관계 2 · 행 관계 1") */
  count?: ReactNode;
  /** 문서 쓰기 트랜잭션 origin(실행 취소 L1) */
  origin?: unknown;
  /** 캔버스 밖에서 보이는 영역을 읽고 화면을 옮길 손잡이(예: 새 표 자리) */
  viewRef?: Ref<CanvasView>;
}

const NO_EDGES: readonly CanvasEdgeView[] = [];

type CanvasFlowProps = Omit<CanvasProps, 'renderNode' | 'children' | 'viewRef'>;

function useSelectionInput({
  selectedId,
  onSelectionChange,
  selectedIds,
  onSelectedIdsChange,
}: CanvasFlowProps) {
  return useMemo(
    () => ({
      ...(onSelectionChange
        ? {
            single: {
              selectedId: selectedId ?? null,
              onSelect: onSelectionChange,
            },
          }
        : {}),
      ...(selectedIds && onSelectedIdsChange
        ? { many: { selectedIds, onSelectIds: onSelectedIdsChange } }
        : {}),
    }),
    [selectedId, onSelectionChange, selectedIds, onSelectedIdsChange],
  );
}

/** 드래그 도구 → React Flow 끌기 · 고르기 설정 */
function pointerOptions(tool: CanvasPointerTool | undefined) {
  if (tool === CanvasPointerTool.Select) {
    return {
      panOnDrag: [MIDDLE_BUTTON],
      selectionOnDrag: true,
      multiSelectionKeyCode: ADD_SELECTION_KEY,
    };
  }
  if (tool === CanvasPointerTool.Hand) {
    return {
      panOnDrag: true,
      nodesDraggable: false,
      multiSelectionKeyCode: null,
    };
  }
  return { multiSelectionKeyCode: null };
}

function usePaneClick(onPaneClick: CanvasProps['onPaneClick']) {
  const { screenToFlowPosition } = useReactFlow();
  return useMemo(
    () =>
      onPaneClick
        ? (event: MouseEvent) =>
            onPaneClick(
              screenToFlowPosition({ x: event.clientX, y: event.clientY }),
            )
        : undefined,
    [onPaneClick, screenToFlowPosition],
  );
}

function useFlowProps(props: CanvasFlowProps) {
  const { isValidConnection } = props;
  const selection = useSelectionInput(props);
  const { select, flow } = useCanvasFlow({
    ...props,
    edges: props.edges ?? NO_EDGES,
    selection,
  });
  const validate = useCallback(
    (connection: Edge | Connection) =>
      isValidConnection?.({
        source: connection.source,
        sourceHandle: connection.sourceHandle ?? null,
        target: connection.target,
        targetHandle: connection.targetHandle ?? null,
      }) ?? true,
    [isValidConnection],
  );
  const edgeActions = useMemo<CanvasEdgeActions>(
    () => ({
      select,
      ...(props.onEdgeChange ? { change: props.onEdgeChange } : {}),
    }),
    [select, props.onEdgeChange],
  );
  return { flow, validate, edgeActions };
}

function CanvasViewBinding({
  viewRef,
}: {
  viewRef: Ref<CanvasView> | undefined;
}) {
  useCanvasView(viewRef);
  return null;
}

function CanvasFlow(props: CanvasFlowProps) {
  const { toolbar, count, onDeleteEdge, panels, nodes } = props;
  const { flow, validate, edgeActions } = useFlowProps(props);
  useKeepSelectionVisible(props.keepSelectionVisible ?? false);
  const onPaneClick = usePaneClick(props.onPaneClick);

  return (
    <CanvasEdgeContext value={edgeActions}>
      <ReactFlow
        className="polaris-canvas"
        {...flow}
        isValidConnection={validate}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        connectionMode={ConnectionMode.Loose}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        fitView
        fitViewOptions={FIT_VIEW_OPTIONS}
        onlyRenderVisibleElements
        panOnScroll
        nodesDraggable={nodes === undefined}
        selectionKeyCode={null}
        {...pointerOptions(props.pointerTool)}
        {...(onPaneClick ? { onPaneClick } : {})}
        deleteKeyCode={onDeleteEdge ? DELETE_KEYS : null}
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
        {panels}
        <CanvasZoomControls />
      </ReactFlow>
    </CanvasEdgeContext>
  );
}

/**
 * 기획 캔버스 공통 틀(React Flow). 문서(Y.Doc)가 원본이고 화면은 controlled로 그린다.
 * 편집기는 노드 내용 · 선 · 도구 모음 · 개수 글자만 넘긴다
 */
export function Canvas({
  renderNode,
  children,
  viewRef,
  ...props
}: CanvasProps) {
  return (
    <CanvasRenderContext.Provider value={renderNode}>
      <ReactFlowProvider>
        <CanvasFlow {...props} />
        <CanvasViewBinding viewRef={viewRef} />
        {children}
      </ReactFlowProvider>
    </CanvasRenderContext.Provider>
  );
}
