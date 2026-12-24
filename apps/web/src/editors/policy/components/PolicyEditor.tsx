import {
  type PolicySummary,
  selectPolicyRelations,
  selectPolicySummary,
} from '@polaris/doc-model';
import { POLICY_ROW_LIMIT } from '@polaris/schema';
import { Download, Link2, Plus } from 'lucide-react';
import { type RefObject, useEffect, useMemo } from 'react';
import type * as Y from 'yjs';
import { routeEditorWrites } from '@/editors/blocks';
import {
  Canvas,
  type CanvasToolbarProps,
  type CanvasView,
  SINGLE_CANVAS_PAGE,
} from '@/editors/canvas';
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
import {
  type RevealLinkRowInput,
  useRevealLinkRow,
} from '@/editors/policy/hooks/use-reveal-link-row';
import { useRowLinks } from '@/editors/policy/hooks/use-row-links';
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
  linkRowRef: (cell: HTMLElement | null) => void;
  editLinks: (rowId: string) => void;
  requestRowDelete: (rowIds: readonly string[], done: () => void) => void;
}

/** 편집기 문맥 값: 문서 · 실행 취소 origin · 행 수 한도 · 연결 패널 행 · 행 삭제 확인 */
function usePolicyContext({ rowCount, ...rest }: PolicyContextInput) {
  const rowLimitReached = rowCount >= POLICY_ROW_LIMIT;
  const { doc, undoOrigin, linkRowId, linkRowRef, editLinks } = rest;
  const { requestRowDelete } = rest;
  return useMemo(
    () => ({
      doc,
      undoOrigin,
      rowLimitReached,
      linkRowId,
      linkRowRef,
      editLinks,
      requestRowDelete,
    }),
    [
      doc,
      undoOrigin,
      rowLimitReached,
      linkRowId,
      linkRowRef,
      editLinks,
      requestRowDelete,
    ],
  );
}

interface EditorStateInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  follow: FollowRequest | undefined;
  selection: { selectedId: string | null; clear: () => void };
  summary: PolicySummary;
  viewRef: RefObject<CanvasView | null>;
}

/** 편집기 문맥(행 연결 패널 · 행 삭제 확인 포함)과 패널 닫기 · 삭제 확인 상태 */
function usePolicyEditorState(input: EditorStateInput) {
  const { doc, undoOrigin, follow, selection, summary, viewRef } = input;
  const rowLinks = useRowLinks(doc, follow, selection.clear);
  const rowDelete = useRowDeleteConfirm(doc, undoOrigin);
  const relations = useDocSelector(doc, selectPolicyRelations);
  const relationOpen = relations.some(({ id }) => id === selection.selectedId);
  const context = usePolicyContext({
    doc,
    undoOrigin,
    rowCount: summary.rowCount,
    linkRowId: relationOpen ? null : rowLinks.linkRowId,
    linkRowRef: rowLinks.linkRowRef,
    editLinks: rowLinks.editLinks,
    requestRowDelete: rowDelete.request,
  });
  const reveal: RevealLinkRowInput = {
    doc,
    viewRef,
    request: relationOpen ? null : rowLinks.request,
    cell: rowLinks.cell,
  };
  return { context, closeLinks: rowLinks.close, rowDelete, reveal };
}

/** 연결 패널을 연 행의 `#` 칸이 보이게 화면을 맞춘다(결정 5). Canvas 안(children)에서 그린다 */
function LinkRowReveal(props: RevealLinkRowInput) {
  useRevealLinkRow(props);
  return null;
}

interface PolicyPanelsProps {
  selection: ReturnType<typeof useRelationEditing>['selection'];
  onCloseLinks: () => void;
  reveal: RevealLinkRowInput;
}

/** 오른쪽 패널 자리: 관계선 속성(POL-9) 또는 행 연결(POL-12). 하나만 열린다 */
function PolicyPanels({ selection, onCloseLinks, reveal }: PolicyPanelsProps) {
  const { doc, undoOrigin, linkRowId } = usePolicyEditor();
  return (
    <>
      <LinkRowReveal {...reveal} />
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
  const state = { doc, undoOrigin, follow, selection, summary, viewRef };
  const { context, closeLinks, rowDelete, reveal } =
    usePolicyEditorState(state);
  const { inputRef: csvInput, choose: chooseCsv } = useCsvChooser();
  const start = { onAddTable: openNaming, onImportCsv: chooseCsv };
  const toolbar = usePolicyToolbar({
    ...start,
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
            panels={empty && <PolicyEmptyState {...start} />}
            origin={undoOrigin}
            viewRef={viewRef}
            pointerPage={SINGLE_CANVAS_PAGE}
            keepSelectionVisible={context.linkRowId === null}
            {...canvas}
            selectedId={selection.selectedId}
            onSelectionChange={selection.setSelectedId}
          >
            <PolicyPanels
              selection={selection}
              onCloseLinks={closeLinks}
              reveal={reveal}
            />
          </Canvas>
          <RelationLinkHint linking={link.linking} notice={link.notice} />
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
