import '@xyflow/react/dist/style.css';
import '@/editors/canvas/components/canvas.css';
import {
  Background,
  BackgroundVariant,
  type Connection,
  ConnectionMode,
  type Edge,
  type FitViewOptions,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import {
  type MouseEvent,
  type Ref,
  type RefObject,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  CANVAS_EDGE_TYPE,
  CANVAS_NODE_TYPE,
  CANVAS_STEP_EDGE_TYPE,
  FIT_VIEW_OPTIONS,
  MAX_ZOOM,
  MIN_ZOOM,
  PLANNING_CANVAS_CLASS,
  TOP_BAR_FIT_VIEW_OPTIONS,
} from '@/editors/canvas/lib/canvas-config';
import { CanvasRenderContext } from '@/editors/canvas/hooks/canvas-render-context';
import {
  type CanvasEdgeActions,
  CanvasEdgeContext,
} from '@/editors/canvas/hooks/canvas-edge-context';
import type { CanvasProps } from '@/editors/canvas/lib/canvas-options';
import {
  type CanvasEdgeView,
  CanvasPointerTool,
} from '@/editors/canvas/lib/canvas-types';
import { CanvasEdge } from '@/editors/canvas/components/CanvasEdge';
import { CanvasNode } from '@/editors/canvas/components/CanvasNode';
import { CanvasStepEdge } from '@/editors/canvas/components/CanvasStepEdge';
import { CanvasCommentLayer } from '@/editors/canvas/components/CanvasCommentLayer';
import { CanvasToolbar } from '@/editors/canvas/components/CanvasToolbar';
import { CommentToolKeys } from '@/editors/canvas/components/CommentToolKeys';
import { CommentToolProvider } from '@/editors/canvas/hooks/comment-tool';
import { useCanvasCommentTool } from '@/editors/canvas/hooks/use-canvas-comment-tool';
import { CanvasPointers } from '@/editors/canvas/pointers';
import { CanvasOmittedNotice } from '@/editors/canvas/components/CanvasOmittedNotice';
import { CanvasZoomControls } from '@/editors/canvas/components/CanvasZoomControls';
import { useCanvasCapture } from '@/editors/canvas/hooks/use-canvas-capture';
import { useCanvasFlow } from '@/editors/canvas/hooks/use-canvas-flow';
import { useKeepSelectionVisible } from '@/editors/canvas/hooks/use-keep-selection-visible';
import { useZoomVariable } from '@/editors/canvas/hooks/use-zoom-variable';
import {
  type CanvasView,
  useCanvasView,
} from '@/editors/canvas/hooks/use-canvas-view';
import { cx } from '@/ui';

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

function ignoreNodeClick() {}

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
  if (tool === CanvasPointerTool.Manual) {
    return {
      panOnDrag: [MIDDLE_BUTTON],
      nodesDraggable: false,
      elementsSelectable: false,
      multiSelectionKeyCode: null,
      // 고르지도 끌지도 않는 노드는 React Flow가 포인터를 끄므로, 빈 누르기 처리기로 노드가 눌리게 둔다
      onNodeClick: ignoreNodeClick,
      // 끌 수 없는 노드는 화면 이동 제외 표시가 빠져 더블클릭이 확대로 먹히므로 끈다(더블클릭은 편집기 몫)
      zoomOnDoubleClick: false,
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

/** 처음 맞출 노드. React Flow는 처음 한 번만 읽어 첫 값을 그대로 둔다 */
function useInitialFit(
  ids: readonly string[] | undefined,
  base: FitViewOptions,
): FitViewOptions {
  const [options] = useState<FitViewOptions>(() =>
    ids && ids.length > 0
      ? { ...base, nodes: ids.map((id) => ({ id })) }
      : base,
  );
  return options;
}

function CanvasViewBinding({
  viewRef,
}: {
  viewRef: Ref<CanvasView> | undefined;
}) {
  useCanvasView(viewRef);
  return null;
}

function CanvasZoomBinding({
  target,
}: {
  target: RefObject<HTMLDivElement | null>;
}) {
  useZoomVariable(target);
  return null;
}

interface CanvasOverlaysProps extends CanvasFlowProps {
  scope: RefObject<HTMLDivElement | null>;
  fitOptions: FitViewOptions;
}

/** 노드 위에 떠 있는 것: 개수 · 도구 모음 · 편집기 막대 · 댓글 층 · 확대 조절 · 포인터 층 */
function CanvasOverlays(props: CanvasOverlaysProps) {
  const { count, toolbar, panels, zoomPosition, pointerPage } = props;
  return (
    <>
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
      <CanvasCommentLayer />
      <CanvasZoomControls
        {...(zoomPosition ? { position: zoomPosition } : {})}
        fitOptions={props.fitOptions}
      />
      {pointerPage !== undefined && (
        <CanvasPointers
          scope={props.scope}
          page={pointerPage}
          isTyping={props.isTyping}
        />
      )}
    </>
  );
}

function CanvasFlow(props: CanvasFlowProps) {
  const { onDeleteEdge, nodes } = props;
  const { flow, validate, edgeActions } = useFlowProps(props);
  const fitOptions = props.fitBelowTopBar
    ? TOP_BAR_FIT_VIEW_OPTIONS
    : FIT_VIEW_OPTIONS;
  const fitViewOptions = useInitialFit(props.initialFitIds, fitOptions);
  useKeepSelectionVisible(props.keepSelectionVisible ?? false);
  const onPaneClick = usePaneClick(props.onPaneClick);
  const root = useRef<HTMLDivElement>(null);
  useCanvasCapture(root);

  return (
    <CanvasEdgeContext value={edgeActions}>
      <ReactFlow
        ref={root}
        className={cx(
          'polaris-canvas',
          !props.layered && PLANNING_CANVAS_CLASS,
        )}
        {...flow}
        isValidConnection={validate}
        nodeTypes={NODE_TYPES}
        edgeTypes={EDGE_TYPES}
        connectionMode={ConnectionMode.Loose}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        fitView
        fitViewOptions={fitViewOptions}
        onlyRenderVisibleElements
        panOnScroll
        nodesDraggable={nodes === undefined}
        elevateNodesOnSelect={!props.layered}
        selectionKeyCode={null}
        {...pointerOptions(props.pointerTool)}
        {...(onPaneClick ? { onPaneClick } : {})}
        deleteKeyCode={onDeleteEdge ? DELETE_KEYS : null}
        proOptions={PRO_OPTIONS}
      >
        <Background variant={BackgroundVariant.Dots} />
        <CanvasZoomBinding target={root} />
        <CommentToolKeys scope={root} enabled={!props.commentTool} />
        <CanvasOverlays {...props} scope={root} fitOptions={fitOptions} />
        <CanvasOmittedNotice hasNodes={flow.nodes.length > 0} />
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
  const commentTool = useCanvasCommentTool(props.commentTool);
  return (
    <CanvasRenderContext.Provider value={renderNode}>
      <CommentToolProvider value={commentTool}>
        <ReactFlowProvider>
          <CanvasFlow {...props} />
          <CanvasViewBinding viewRef={viewRef} />
          {children}
        </ReactFlowProvider>
      </CommentToolProvider>
    </CanvasRenderContext.Provider>
  );
}
