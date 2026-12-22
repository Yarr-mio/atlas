import type { QaTcContent } from '@polaris/schema';
import { useMemo, useState } from 'react';
import { QaTcBoardView } from '@/features/qa/components/QaTcBoardView';
import { type QaTcDeleteKind } from '@/features/qa/components/QaTcDeleteDialog';
import { QaTcStatus } from '@/features/qa/components/QaTcStatus';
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
export function QaTcBoard(props: QaTcBoardProps) {
  const { content, doc, readOnly, connection, presence, awareness, origin } =
    props;
  const { loaded, pendingImport, onPendingImportDone } = props;
  const { panelSheet, panelRow, onOpenPanel, onClosePanel } = props;
  const { sheet, setActiveId } = useBoardSheet(content, panelSheet);
  const deletion = useBoardDeletion();
  const { deleting, setDeleting } = deletion;
  const [limitMessage, setLimitMessage] = useState<string | null>(null);
  const { peers, publish } = useQaTcSelection(awareness);
  const actions = useMemo(
    () => qaTcActions(doc, setLimitMessage, origin),
    [doc, origin],
  );
  const selectSheet = (sheetId: string) => {
    setActiveId(sheetId);
    if (panelRow) {
      onClosePanel();
    }
  };
  const closePanel = () => {
    if (panelSheet) {
      setActiveId(panelSheet);
    }
    onClosePanel();
  };
  if (!sheet) {
    return null;
  }
  return (
    <QaTcBoardView
      upload={
        <QaTcXlsxUpload
          {...{ doc, content, actions, loaded, readOnly }}
          pending={pendingImport}
          onPendingDone={onPendingImportDone}
          onImported={selectSheet}
          onNotice={setLimitMessage}
        />
      }
      {...{ content, readOnly, peers, actions, presence, connection, origin }}
      {...{ sheet, panelSheet, panelRow, deleting, limitMessage }}
      onSelect={selectSheet}
      onDeleteSheet={(sheetId) =>
        setDeleting({ kind: 'sheet', itemId: sheetId })
      }
      onLocate={publish}
      onNotice={setLimitMessage}
      onDeleteItem={(kind, itemId) => setDeleting({ kind, itemId })}
      onOpenPanel={onOpenPanel}
      onClosePanel={closePanel}
      onCancelDelete={() => setDeleting(null)}
      onConfirmDelete={() => deletion.confirm(actions, sheet)}
    />
  );
}
