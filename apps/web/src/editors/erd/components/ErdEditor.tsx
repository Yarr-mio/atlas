import '@/editors/erd/components/erd-editor.css';
import { Download, Link2, Plus } from 'lucide-react';
import { type MouseEvent, useMemo } from 'react';
import { Canvas, CanvasHint, type CanvasToolbarProps } from '@/editors/canvas';
import { ErdEmptyState } from '@/editors/erd/components/ErdEmptyState';
import { ErdPanels } from '@/editors/erd/components/ErdPanels';
import { ErdTableCard } from '@/editors/erd/components/ErdTableCard';
import { ExportMenu } from '@/editors/erd/exchange/components/ExportMenu';
import { SchemaImport } from '@/editors/erd/exchange/components/SchemaImport';
import { useErdExport } from '@/editors/erd/exchange/hooks/use-erd-export';
import { ErdEditorContext } from '@/editors/erd/hooks/erd-editor-context';
import {
  type ErdEditingInput,
  useErdEditing,
} from '@/editors/erd/hooks/use-erd-editing';
import {
  CanvasCaptureContext,
  ExportNotice,
  useCanvasCaptureState,
} from '@/shared/export';

const PANE_CLASS = 'react-flow__pane';

const renderTable = (id: string) => <ErdTableCard tableId={id} />;

interface ToolbarInput {
  onImport: () => void;
  onLink: () => void;
  linking: boolean;
  onAddTable: () => void;
}

/** 도구 모음(D13): 가져오기 · 관계 연결 | 테이블 추가 */
function useErdToolbar({
  onImport,
  onLink,
  linking,
  onAddTable,
}: ToolbarInput): CanvasToolbarProps {
  return useMemo(
    () => ({
      actions: [
        {
          label: 'DBML · Prisma 가져오기',
          icon: <Download />,
          onClick: onImport,
        },
        {
          label: '관계 연결',
          icon: <Link2 />,
          onClick: onLink,
          pressed: linking,
        },
      ],
      create: { label: '테이블 추가', icon: <Plus />, onClick: onAddTable },
    }),
    [onImport, onLink, linking, onAddTable],
  );
}

type ErdEditing = ReturnType<typeof useErdEditing>;

/** 테이블 카드 · 관계선 캔버스와 오른쪽 패널 */
function ErdCanvas({ editor }: { editor: ErdEditing }) {
  const { context, selection, focusTableId } = editor;
  const { viewRef, addTable, chooseImport } = editor;
  const { doc, undoOrigin, model, linking } = context;
  const { selectedId } = selection;
  const toolbar = useErdToolbar({
    onImport: chooseImport,
    onLink: editor.toggleLinking,
    linking: linking !== null,
    onAddTable: addTable,
  });
  return (
    <Canvas
      doc={doc}
      renderNode={renderTable}
      origin={undoOrigin}
      viewRef={viewRef}
      count={`테이블 ${model.cards.size} · 관계 ${model.relations.length}`}
      toolbar={model.cards.size === 0 ? undefined : toolbar}
      keepSelectionVisible
      {...editor.canvas}
      selectedId={selectedId}
      onSelectionChange={selection.setSelectedId}
      {...(focusTableId === null ? {} : { initialFitIds: [focusTableId] })}
    >
      <ErdPanels
        selectedId={selectedId}
        focusTableId={focusTableId}
        onClose={selection.clear}
      />
    </Canvas>
  );
}

export type ErdEditorProps = ErdEditingInput;

/** ERD 편집기(D13): 공통 캔버스 위 테이블 카드들과 관계선, 고른 것의 속성 패널, 가져오기 · 내보내기 */
export function ErdEditor(props: ErdEditorProps) {
  const { doc, undoOrigin } = props;
  const editor = useErdEditing(props);
  const { context, viewRef, addTable, addTableAt, chooseImport } = editor;
  const { capture, register } = useCanvasCaptureState();
  const exporter = useErdExport(doc, capture);
  const empty = context.model.cards.size === 0;
  // 캔버스의 더블클릭 확대보다 먼저 받아야 해서 capture로 듣는다
  const addOnPane = (event: MouseEvent<HTMLElement>) => {
    const { target, clientX: x, clientY: y } = event;
    if (target instanceof Element && target.classList.contains(PANE_CLASS)) {
      event.stopPropagation();
      addTableAt({ x, y });
    }
  };
  return (
    <ErdEditorContext value={context}>
      <CanvasCaptureContext value={register}>
        <div
          className="erd-editor relative h-full"
          onDoubleClickCapture={addOnPane}
        >
          <ErdCanvas editor={editor} />
          {context.linking && <CanvasHint>{context.linking.hint}</CanvasHint>}
          {empty ? (
            <ErdEmptyState onAddTable={addTable} onImport={chooseImport} />
          ) : (
            <ExportMenu
              busy={exporter.busy}
              onDbml={exporter.exportDbml}
              onPng={exporter.exportPng}
            />
          )}
        </div>
      </CanvasCaptureContext>
      <SchemaImport
        doc={doc}
        undoOrigin={undoOrigin}
        viewRef={viewRef}
        inputRef={editor.importRef}
      />
      <ExportNotice status={exporter.status} />
    </ErdEditorContext>
  );
}
