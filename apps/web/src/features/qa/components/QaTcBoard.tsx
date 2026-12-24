import type { QaTcContent } from '@polaris/schema';
import { useMemo, useState } from 'react';
import { QaTcBoardView } from '@/features/qa/components/QaTcBoardView';
import { type QaTcDeleteKind } from '@/features/qa/components/QaTcDeleteDialog';
import { QaTcStatus } from '@/features/qa/components/QaTcStatus';
import { QaTcXlsxExport } from '@/features/qa/components/QaTcXlsxExport';
import { QaTcXlsxUpload } from '@/features/qa/components/QaTcXlsxUpload';
import { useQaTcSelection } from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcXlsxPending } from '@/features/qa/hooks/use-qa-tc-xlsx';
import { qaTcActions } from '@/features/qa/lib/qa-tc-commands';
import { PresenceAvatars } from '@/features/document-presence';
import type { UndoOrigin } from '@/shared/undo';

interface DeleteTarget {
  kind: QaTcDeleteKind;
  itemId: string;
}

export interface QaTcBoardProps {
  content: QaTcContent;
  doc: Parameters<typeof qaTcActions>[0];
  readOnly: boolean;
  connection: Parameters<typeof QaTcStatus>[0]['connection'];
  presence: Parameters<typeof PresenceAvatars>[0]['others'];
  awareness: Parameters<typeof useQaTcSelection>[0];
  origin: UndoOrigin;
  loaded: boolean;
  pendingImport: QaTcXlsxPending | null;
  onPendingImportDone: () => void;
  panelSheet?: string;
  panelRow?: string;
  onOpenPanel: (sheetId: string, rowId: string) => void;
  onClosePanel: () => void;
  ws?: string;
  projectKey?: string;
  qaCaseId?: string;
  qaCaseSeq?: number;
}

function useBoardDeletion() {
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const confirm = (
    actions: ReturnType<typeof qaTcActions>,
    sheet: QaTcContent['sheets'][number] | undefined,
  ) => {
    if (deleting && sheet) {
      actions.remove(sheet.id, deleting.itemId, deleting.kind);
    }
    setDeleting(null);
  };
  return { deleting, setDeleting, confirm };
}

function requestedSheet(
  content: QaTcContent,
  panelSheet: string | undefined,
): string | null {
  if (!panelSheet) {
    return null;
  }
  return content.sheets.some((item) => item.id === panelSheet)
    ? panelSheet
    : null;
}

function useBoardSheet(content: QaTcContent, panelSheet: string | undefined) {
  const urlSheet = requestedSheet(content, panelSheet);
  const [activeId, setActiveId] = useState(
    urlSheet ?? content.sheets[0]?.id ?? '',
  );
  const sheetId = urlSheet ?? activeId;
  const sheet =
    content.sheets.find((item) => item.id === sheetId) ?? content.sheets[0];
  return { sheet, setActiveId };
}

/** TC 시트 도구 모음, 표, 상세 패널 */
function useBoardState(props: QaTcBoardProps) {
  const { sheet, setActiveId } = useBoardSheet(props.content, props.panelSheet);
  const deletion = useBoardDeletion();
  const [limitMessage, setLimitMessage] = useState<string | null>(null);
  const { peers, publish } = useQaTcSelection(props.awareness);
  const actions = useMemo(
    () => qaTcActions(props.doc, setLimitMessage, props.origin),
    [props.doc, props.origin],
  );
  const selectSheet = (sheetId: string) => {
    setActiveId(sheetId);
    if (props.panelRow) {
      props.onClosePanel();
    }
  };
  const closePanel = () => {
    if (props.panelSheet) {
      setActiveId(props.panelSheet);
    }
    props.onClosePanel();
  };
  return {
    sheet,
    deletion,
    limitMessage,
    setLimitMessage,
    peers,
    publish,
    actions,
    selectSheet,
    closePanel,
  };
}

export function QaTcBoard(props: QaTcBoardProps) {
  const state = useBoardState(props);
  const { sheet } = state;
  if (!sheet) {
    return null;
  }
  return (
    <QaTcBoardView
      upload={
        <BoardUpload
          content={props.content}
          doc={props.doc}
          actions={state.actions}
          loaded={props.loaded}
          readOnly={props.readOnly}
          pendingImport={props.pendingImport}
          onPendingImportDone={props.onPendingImportDone}
          onImported={state.selectSheet}
          onNotice={state.setLimitMessage}
        />
      }
      content={props.content}
      readOnly={props.readOnly}
      peers={state.peers}
      actions={state.actions}
      presence={props.presence}
      connection={props.connection}
      origin={props.origin}
      sheet={sheet}
      panelSheet={props.panelSheet}
      panelRow={props.panelRow}
      deleting={state.deletion.deleting}
      limitMessage={state.limitMessage}
      onSelect={state.selectSheet}
      onDeleteSheet={(sheetId) =>
        state.deletion.setDeleting({ kind: 'sheet', itemId: sheetId })
      }
      onLocate={state.publish}
      onNotice={state.setLimitMessage}
      onDeleteItem={(kind, itemId) =>
        state.deletion.setDeleting({ kind, itemId })
      }
      onOpenPanel={props.onOpenPanel}
      onClosePanel={state.closePanel}
      ws={props.ws}
      projectKey={props.projectKey}
      qaCaseId={props.qaCaseId}
      qaCaseSeq={props.qaCaseSeq}
      onCancelDelete={() => state.deletion.setDeleting(null)}
      onConfirmDelete={() => state.deletion.confirm(state.actions, sheet)}
    />
  );
}

function BoardUpload({
  content,
  doc,
  actions,
  loaded,
  readOnly,
  pendingImport,
  onPendingImportDone,
  onImported,
  onNotice,
}: {
  content: QaTcContent;
  doc: QaTcBoardProps['doc'];
  actions: ReturnType<typeof qaTcActions>;
  loaded: boolean;
  readOnly: boolean;
  pendingImport: QaTcXlsxPending | null;
  onPendingImportDone: () => void;
  onImported: (sheetId: string) => void;
  onNotice: (message: string | null) => void;
}) {
  return (
    <>
      <QaTcXlsxExport content={content} />
      <QaTcXlsxUpload
        {...{ doc, content, actions, loaded, readOnly }}
        pending={pendingImport}
        onPendingDone={onPendingImportDone}
        onImported={onImported}
        onNotice={onNotice}
      />
    </>
  );
}
