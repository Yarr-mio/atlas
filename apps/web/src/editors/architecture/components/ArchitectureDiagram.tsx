import '@/editors/architecture/components/architecture-editor.css';
import { ArchitectureNodeKind } from '@polaris/schema';
import { Plus, Spline, Upload } from 'lucide-react';
import { useMemo } from 'react';
import { ArchitectureNodeCard } from '@/editors/architecture/components/ArchitectureNodeCard';
import { ArchitecturePanels } from '@/editors/architecture/components/ArchitecturePanels';
import { NODE_KIND_ICON } from '@/editors/architecture/components/node-kind-icon';
import { ArchitectureEditorContext } from '@/editors/architecture/hooks/architecture-context';
import {
  type ArchitectureEditingInput,
  useArchitectureEditing,
} from '@/editors/architecture/hooks/use-architecture-editing';
import { NODE_KIND_LABEL } from '@/editors/architecture/lib/node-kinds';
import { Canvas, CanvasHint, type CanvasToolbarProps } from '@/editors/canvas';
import {
  CanvasCaptureContext,
  ExportNotice,
  useCanvasCaptureState,
  useCanvasPng,
} from '@/shared/export';
import { IconButton } from '@/ui';

const FILE_NAME = '아키텍처 개요';
const EMPTY = '아직 노드가 없습니다. 아래 도구로 서비스를 추가하세요';

const { service } = ArchitectureNodeKind.enum;
const SIDE_KINDS = ArchitectureNodeKind.options.filter(
  (kind) => kind !== service,
);

const renderNode = (id: string) => <ArchitectureNodeCard nodeId={id} />;

type Editing = ReturnType<typeof useArchitectureEditing>;

export interface ArchitectureDiagramProps extends ArchitectureEditingInput {
  /** 링크로 열어 보일 노드 */
  focusItemId: string | null;
}

/** 도구 모음(D14): 데이터베이스 · 외부 시스템 · 큐 추가 · 화살표 잇기 | 서비스 추가 */
function useToolbar({
  addNode,
  toggleLinking,
  context,
}: Editing): CanvasToolbarProps {
  const linking = context.linking !== null;
  return useMemo(
    () => ({
      actions: [
        ...SIDE_KINDS.map((kind) => {
          const Icon = NODE_KIND_ICON[kind];
          return {
            label: `${NODE_KIND_LABEL[kind]} 추가`,
            icon: <Icon />,
            onClick: () => addNode(kind),
          };
        }),
        {
          label: '화살표 잇기',
          icon: <Spline />,
          onClick: toggleLinking,
          pressed: linking,
        },
      ],
      create: {
        label: `${NODE_KIND_LABEL.service} 추가`,
        icon: <Plus />,
        onClick: () => addNode(service),
      },
    }),
    [addNode, toggleLinking, linking],
  );
}

function DiagramCanvas({
  editor,
  selection,
  focusItemId,
}: Pick<ArchitectureDiagramProps, 'selection' | 'focusItemId'> & {
  editor: Editing;
}) {
  const { context, viewRef } = editor;
  const { doc, undoOrigin, view } = context;
  const toolbar = useToolbar(editor);
  return (
    <Canvas
      doc={doc}
      renderNode={renderNode}
      origin={undoOrigin}
      viewRef={viewRef}
      count={`노드 ${view.nodes.length} · 화살표 ${view.arrows.length}`}
      toolbar={toolbar}
      keepSelectionVisible
      {...editor.canvas}
      selectedId={selection.selectedId}
      onSelectionChange={selection.setSelectedId}
      {...(focusItemId === null ? {} : { initialFitIds: [focusItemId] })}
    >
      <ArchitecturePanels
        selectedId={selection.selectedId}
        focusItemId={focusItemId}
        onClose={selection.clear}
      />
    </Canvas>
  );
}

/** 구성도(D14 위쪽): 공통 캔버스 위 노드와 화살표, 고른 것의 속성 패널, PNG 내보내기 */
export function ArchitectureDiagram({
  focusItemId,
  ...editing
}: ArchitectureDiagramProps) {
  const editor = useArchitectureEditing(editing);
  const { context } = editor;
  const { capture, register } = useCanvasCaptureState();
  const png = useCanvasPng(FILE_NAME, capture);
  const empty = context.view.nodes.length === 0;
  return (
    <ArchitectureEditorContext value={context}>
      <CanvasCaptureContext value={register}>
        <div className="architecture-canvas relative h-full">
          <DiagramCanvas
            editor={editor}
            selection={editing.selection}
            focusItemId={focusItemId}
          />
          {context.linking && <CanvasHint>{context.linking.hint}</CanvasHint>}
          {empty ? (
            !context.linking && <CanvasHint>{EMPTY}</CanvasHint>
          ) : (
            <IconButton
              variant="secondary"
              label="PNG 내보내기"
              icon={<Upload />}
              disabled={png.busy}
              onClick={png.exportPng}
              className="absolute top-4 right-4 z-10"
            />
          )}
        </div>
      </CanvasCaptureContext>
      <ExportNotice status={png.status} />
    </ArchitectureEditorContext>
  );
}
