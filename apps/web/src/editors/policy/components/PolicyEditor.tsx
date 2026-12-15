import { type PolicySummary, selectPolicySummary } from '@polaris/doc-model';
import { POLICY_ROW_LIMIT } from '@polaris/schema';
import { Download, Link2, Plus } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import type * as Y from 'yjs';
import { routeEditorWrites } from '@/editors/blocks';
import { Canvas, type CanvasToolbarProps } from '@/editors/canvas';
import { AddTableDialog } from '@/editors/policy/components/AddTableDialog';
import { CsvImport } from '@/editors/policy/csv/components/CsvImport';
import { useCsvChooser } from '@/editors/policy/csv/hooks/use-csv-chooser';
import { PolicyEditorContext } from '@/editors/policy/hooks/policy-editor-context';
import { PolicyEmptyState } from '@/editors/policy/components/PolicyEmptyState';
import { PolicyTableCard } from '@/editors/policy/components/PolicyTableCard';
import { RelationLinkHint } from '@/editors/policy/relations/components/RelationLinkHint';
import { RelationLinkingContext } from '@/editors/policy/relations/hooks/relation-linking';
import { RelationPanel } from '@/editors/policy/relations/components/RelationPanel';
import { useRelationEditing } from '@/editors/policy/relations/hooks/use-relation-editing';
import { useNewTable } from '@/editors/policy/hooks/use-new-table';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface PolicyEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
}

const renderTable = (id: string) => <PolicyTableCard tableId={id} />;

const countText = ({
  tableCount,
  tableRelationCount,
  rowRelationCount,
}: PolicySummary) =>
  `표 ${tableCount} · 표 관계 ${tableRelationCount} · 행 관계 ${rowRelationCount}`;

interface ToolbarInput {
  onAddTable: () => void;
  onImportCsv: () => void;
  onLink: () => void;
  linking: boolean;
}

function toolbarOf({
  onAddTable,
  onImportCsv,
  onLink,
  linking,
}: ToolbarInput): CanvasToolbarProps {
  return {
    actions: [
      { label: 'CSV 가져오기', icon: <Download />, onClick: onImportCsv },
      {
        label: '관계 연결',
        icon: <Link2 />,
        onClick: onLink,
        pressed: linking,
      },
    ],
    create: { label: '표 추가', icon: <Plus />, onClick: onAddTable },
  };
}

/** 도구 모음(POL-T): CSV 가져오기 · 관계 연결 | 표 추가 */
function usePolicyToolbar({
  onAddTable,
  onImportCsv,
  onLink,
  linking,
}: ToolbarInput): CanvasToolbarProps {
  return useMemo(
    () => toolbarOf({ onAddTable, onImportCsv, onLink, linking }),
    [onAddTable, onImportCsv, onLink, linking],
  );
}

/** 편집기 문맥 값: 문서 · 실행 취소 origin · 행 수 한도에 닿았는지 */
function usePolicyContext(
  doc: Y.Doc,
  undoOrigin: UndoOrigin,
  rowCount: number,
) {
  const rowLimitReached = rowCount >= POLICY_ROW_LIMIT;
  return useMemo(
    () => ({ doc, undoOrigin, rowLimitReached }),
    [doc, undoOrigin, rowLimitReached],
  );
}

/** 정책 정의표 편집기(POL-1 · POL-T): 공통 캔버스 위 표 카드들과 관계선 */
export function PolicyEditor({ doc, undoOrigin }: PolicyEditorProps) {
  useEffect(() => routeEditorWrites(doc, undoOrigin), [doc, undoOrigin]);
  const summary = useDocSelector(doc, selectPolicySummary);
  const { naming, openNaming, closeNaming, createTable, viewRef, placement } =
    useNewTable(doc, undoOrigin);
  const context = usePolicyContext(doc, undoOrigin, summary.rowCount);
  const { selection, canvas, link } = useRelationEditing(doc, undoOrigin);
  const { inputRef: csvInput, choose: chooseCsv } = useCsvChooser();
  const toolbar = usePolicyToolbar({
    onAddTable: openNaming,
    onImportCsv: chooseCsv,
    onLink: link.toggle,
    linking: link.linking !== null,
  });
  const empty = summary.tableCount === 0;

  return (
    <PolicyEditorContext value={context}>
      <RelationLinkingContext value={link.linking}>
        <div className="relative h-full">
          <Canvas
            doc={doc}
            renderNode={renderTable}
            count={countText(summary)}
            toolbar={empty ? undefined : toolbar}
            origin={undoOrigin}
            viewRef={viewRef}
            keepSelectionVisible
            {...canvas}
            selectedId={selection.selectedId}
            onSelectionChange={selection.setSelectedId}
          >
            <RelationPanel
              selectedId={selection.selectedId}
              focusName={selection.createdId === selection.selectedId}
              onClose={selection.clear}
            />
          </Canvas>
          <RelationLinkHint linking={link.linking} notice={link.notice} />
          {empty && (
            <PolicyEmptyState onAddTable={openNaming} onImportCsv={chooseCsv} />
          )}
        </div>
      </RelationLinkingContext>
      <AddTableDialog
        open={naming}
        onClose={closeNaming}
        onSubmit={createTable}
      />
      <CsvImport
        doc={doc}
        undoOrigin={undoOrigin}
        inputRef={csvInput}
        placement={placement}
      />
    </PolicyEditorContext>
  );
}
