import {
  type PolicySummary,
  selectPolicyRelations,
  selectPolicySummary,
} from '@polaris/doc-model';
import { POLICY_ROW_LIMIT } from '@polaris/schema';
import { Download, Link2, Plus } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type * as Y from 'yjs';
import { routeEditorWrites } from '@/editors/blocks';
import { Canvas, type CanvasToolbarProps } from '@/editors/canvas';
import type { FollowRequest } from '@/editors/links';
import { AddTableDialog } from '@/editors/policy/components/AddTableDialog';
import { DeleteRowsDialog } from '@/editors/policy/components/DeleteRowsDialog';
import { PolicyRowLinksPanel } from '@/editors/policy/components/PolicyRowLinksPanel';
import { CsvImport } from '@/editors/policy/csv/components/CsvImport';
import { useCsvChooser } from '@/editors/policy/csv/hooks/use-csv-chooser';
import {
  PolicyEditorContext,
  usePolicyEditor,
} from '@/editors/policy/hooks/policy-editor-context';
import { PolicyEmptyState } from '@/editors/policy/components/PolicyEmptyState';
import { PolicyTableCard } from '@/editors/policy/components/PolicyTableCard';
import { RelationLinkHint } from '@/editors/policy/relations/components/RelationLinkHint';
import { RelationLinkingContext } from '@/editors/policy/relations/hooks/relation-linking';
import { RelationPanel } from '@/editors/policy/relations/components/RelationPanel';
import { useRelationEditing } from '@/editors/policy/relations/hooks/use-relation-editing';
import { useNewTable } from '@/editors/policy/hooks/use-new-table';
import { useRowDeleteConfirm } from '@/editors/policy/hooks/use-row-delete-confirm';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

export interface PolicyEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 연결 따라가기로 고를 정책 행(TR-2). 그 행의 연결 패널을 연다 */
  follow?: FollowRequest;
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

interface PolicyContextInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  rowCount: number;
  linkRowId: string | null;
  editLinks: (rowId: string) => void;
  requestRowDelete: (rowIds: readonly string[], done: () => void) => void;
}

/** 편집기 문맥 값: 문서 · 실행 취소 origin · 행 수 한도 · 연결 패널 행 · 행 삭제 확인 */
function usePolicyContext({ rowCount, ...rest }: PolicyContextInput) {
  const rowLimitReached = rowCount >= POLICY_ROW_LIMIT;
  const { doc, undoOrigin, linkRowId, editLinks, requestRowDelete } = rest;
  return useMemo(
    () => ({
      doc,
      undoOrigin,
      rowLimitReached,
      linkRowId,
      editLinks,
      requestRowDelete,
    }),
    [doc, undoOrigin, rowLimitReached, linkRowId, editLinks, requestRowDelete],
  );
}

/**
 * 연결 패널을 연 정책 행(POL-12). 관계선 패널과 같은 자리라 하나만 연다. 연결을 따라 도착하면(TR-2) 그 행의
 * 패널을 연다(새 요청마다 한 번)
 */
function useRowLinks(
  follow: FollowRequest | undefined,
  clearRelation: () => void,
) {
  const [linkRowId, setLinkRowId] = useState<string | null>(null);
  const [handled, setHandled] = useState<FollowRequest>();
  if (follow && follow !== handled) {
    setHandled(follow);
    setLinkRowId(follow.itemId);
  }
  const editLinks = useCallback(
    (rowId: string) => {
      clearRelation();
      setLinkRowId(rowId);
    },
    [clearRelation],
  );
  const close = useCallback(() => setLinkRowId(null), []);
  return { linkRowId, editLinks, close };
}

interface EditorStateInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  follow: FollowRequest | undefined;
  selection: { selectedId: string | null; clear: () => void };
  summary: PolicySummary;
}

/** 편집기 문맥(행 연결 패널 · 행 삭제 확인 포함)과 패널 닫기 · 삭제 확인 상태 */
function usePolicyEditorState(input: EditorStateInput) {
  const { doc, undoOrigin, follow, selection, summary } = input;
  const rowLinks = useRowLinks(follow, selection.clear);
  const rowDelete = useRowDeleteConfirm(doc, undoOrigin);
  const relations = useDocSelector(doc, selectPolicyRelations);
  const relationOpen = relations.some(({ id }) => id === selection.selectedId);
  const context = usePolicyContext({
    doc,
    undoOrigin,
    rowCount: summary.rowCount,
    linkRowId: relationOpen ? null : rowLinks.linkRowId,
    editLinks: rowLinks.editLinks,
    requestRowDelete: rowDelete.request,
  });
  return { context, closeLinks: rowLinks.close, rowDelete };
}

interface PolicyPanelsProps {
  selection: ReturnType<typeof useRelationEditing>['selection'];
  onCloseLinks: () => void;
}

/** 오른쪽 패널 자리: 관계선 속성(POL-9) 또는 행 연결(POL-12). 하나만 열린다 */
function PolicyPanels({ selection, onCloseLinks }: PolicyPanelsProps) {
  const { doc, undoOrigin, linkRowId } = usePolicyEditor();
  return (
    <>
      <RelationPanel
        selectedId={selection.selectedId}
        focusName={selection.createdId === selection.selectedId}
        onClose={selection.clear}
      />
      {linkRowId && (
        <PolicyRowLinksPanel
          doc={doc}
          undoOrigin={undoOrigin}
          rowId={linkRowId}
          onClose={onCloseLinks}
        />
      )}
    </>
  );
}

/** 정책 정의표 편집기(POL-1 · POL-T): 공통 캔버스 위 표 카드들과 관계선, 행 연결 패널(POL-12) */
export function PolicyEditor({ doc, undoOrigin, follow }: PolicyEditorProps) {
  useEffect(() => routeEditorWrites(doc, undoOrigin), [doc, undoOrigin]);
  const summary = useDocSelector(doc, selectPolicySummary);
  const { naming, openNaming, closeNaming, createTable, viewRef, placement } =
    useNewTable(doc, undoOrigin);
  const { selection, canvas, link } = useRelationEditing(doc, undoOrigin);
  const state = { doc, undoOrigin, follow, selection, summary };
  const { context, closeLinks, rowDelete } = usePolicyEditorState(state);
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
            <PolicyPanels selection={selection} onCloseLinks={closeLinks} />
          </Canvas>
          <RelationLinkHint linking={link.linking} notice={link.notice} />
          {empty && (
            <PolicyEmptyState onAddTable={openNaming} onImportCsv={chooseCsv} />
          )}
        </div>
      </RelationLinkingContext>
      <DeleteRowsDialog confirm={rowDelete} />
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
