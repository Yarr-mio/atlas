import type { QaTcContent } from '@polaris/schema';
import {
  QaTcDeleteDialog,
  type QaTcDeleteKind,
} from '@/features/qa/components/QaTcDeleteDialog';
import { QaTcDetailPanel } from '@/features/qa/components/QaTcDetailPanel';
import { QaTcGrid } from '@/features/qa/components/QaTcGrid';
import { QaTcSheets } from '@/features/qa/components/QaTcSheets';
import { QaTcStatus } from '@/features/qa/components/QaTcStatus';
import { qaTcActions } from '@/features/qa/lib/qa-tc-commands';
import { PresenceAvatars } from '@/features/document-presence';
import type { UndoOrigin } from '@/shared/undo';

export function QaTcToolbar({
  content,
  activeId,
  readOnly,
  peers,
  actions,
  presence,
  connection,
  onSelect,
  onDelete,
  onLocate,
  upload,
}: {
  content: QaTcContent;
  activeId: string;
  readOnly: boolean;
  peers: Parameters<typeof QaTcSheets>[0]['peers'];
  actions: ReturnType<typeof qaTcActions>;
  presence: Parameters<typeof PresenceAvatars>[0]['others'];
  connection: Parameters<typeof QaTcStatus>[0]['connection'];
  onSelect: (sheetId: string) => void;
  onDelete: (sheetId: string) => void;
  onLocate: Parameters<typeof QaTcSheets>[0]['onLocate'];
  upload: Parameters<typeof QaTcSheets>[0]['upload'];
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <QaTcSheets
        upload={upload}
        content={content}
        activeId={activeId}
        readOnly={readOnly}
        peers={peers}
        onSelect={onSelect}
        onAdd={() => {
          const id = actions.addSheet(content);
          if (id) {
            onSelect(id);
          }
        }}
        onRename={actions.renameSheet}
        onDelete={onDelete}
        onLocate={onLocate}
      />
      <div className="flex items-center gap-3">
        <PresenceAvatars others={presence} />
        <QaTcStatus connection={connection} readOnly={readOnly} />
      </div>
    </div>
  );
}

export function LimitNotice({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="text-body-sm text-text-danger">
      {message}
    </p>
  );
}

export interface QaTcBoardViewProps {
  upload: Parameters<typeof QaTcToolbar>[0]['upload'];
  content: QaTcContent;
  readOnly: boolean;
  peers: Parameters<typeof QaTcSheets>[0]['peers'];
  actions: ReturnType<typeof qaTcActions>;
  presence: Parameters<typeof PresenceAvatars>[0]['others'];
  connection: Parameters<typeof QaTcStatus>[0]['connection'];
  origin: UndoOrigin;
  sheet: QaTcContent['sheets'][number];
  panelSheet?: string;
  panelRow?: string;
  deleting: { kind: QaTcDeleteKind; itemId: string } | null;
  limitMessage: string | null;
  onSelect: (sheetId: string) => void;
  onDeleteSheet: (sheetId: string) => void;
  onLocate: Parameters<typeof QaTcSheets>[0]['onLocate'];
  onNotice: (message: string | null) => void;
  onDeleteItem: (kind: QaTcDeleteKind, itemId: string) => void;
  onOpenPanel: (sheetId: string, rowId: string) => void;
  onClosePanel: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  ws?: string;
  projectKey?: string;
  qaCaseId?: string;
  qaCaseSeq?: number;
}

function BoardPanel(props: QaTcBoardViewProps) {
  const { panelSheet, panelRow } = props;
  if (!panelSheet || !panelRow) {
    return null;
  }
  return (
    <QaTcDetailPanel
      content={props.content}
      sheetId={panelSheet}
      rowId={panelRow}
      readOnly={props.readOnly}
      peers={props.peers}
      actions={props.actions}
      onLocate={props.onLocate}
      onClose={props.onClosePanel}
      ws={props.ws}
      projectKey={props.projectKey}
      qaCaseId={props.qaCaseId}
      qaCaseSeq={props.qaCaseSeq}
    />
  );
}

export function QaTcBoardView(props: QaTcBoardViewProps) {
  const { sheet, panelSheet, panelRow } = props;
  return (
    <div className="flex flex-col gap-3">
      <QaTcToolbar
        {...props}
        activeId={sheet.id}
        onDelete={props.onDeleteSheet}
      />
      <LimitNotice message={props.limitMessage} />
      <QaTcGrid
        key={sheet.id}
        sheet={sheet}
        content={props.content}
        origin={props.origin}
        onNotice={props.onNotice}
        readOnly={props.readOnly}
        peers={props.peers}
        actions={props.actions}
        onLocate={props.onLocate}
        onDelete={props.onDeleteItem}
        openRowId={panelSheet === sheet.id ? (panelRow ?? null) : null}
        onOpenRow={(rowId) => props.onOpenPanel(sheet.id, rowId)}
      />
      <BoardPanel {...props} />
      <QaTcDeleteDialog
        kind={props.deleting ? props.deleting.kind : null}
        onCancel={props.onCancelDelete}
        onConfirm={props.onConfirmDelete}
      />
    </div>
  );
}
