import { projectQaTc } from '@polaris/doc-model';
import { qaTcCollabName, type QaTcContent } from '@polaris/schema';
import { useMemo, useRef, useState } from 'react';
import { useDocUndo, type UndoOrigin } from '@/shared/undo';
import {
  QaTcDeleteDialog,
  type QaTcDeleteKind,
} from '@/features/qa/components/QaTcDeleteDialog';
import { QaTcGrid } from '@/features/qa/components/QaTcGrid';
import { QaTcSheets } from '@/features/qa/components/QaTcSheets';
import { QaTcStatus } from '@/features/qa/components/QaTcStatus';
import { QaTcXlsxUpload } from '@/features/qa/components/QaTcXlsxUpload';
import type { QaTcXlsxPending } from '@/features/qa/hooks/use-qa-tc-xlsx';
import { useQaTcSelection } from '@/features/qa/hooks/use-qa-tc-selection';
import { qaTcActions } from '@/features/qa/lib/qa-tc-commands';
import { PresenceAvatars } from '@/features/document-presence';
import { QaTcMentionProvider } from '@/features/qa/components/QaTcMentionMembers';
import { useCollabDocument, useDocSelector } from '@/shared/collab';

export interface QaTcEditorProps {
  ws?: string;
  qaCaseId: string;
  readOnly: boolean;
  collabUrl?: string;
  /** 빈 상태에서 고른 xlsx 가져오기 */
  pendingImport?: QaTcXlsxPending | null;
  onPendingImportDone?: () => void;
}

function QaTcToolbar({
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

interface DeleteTarget {
  kind: QaTcDeleteKind;
  itemId: string;
}

interface QaTcBoardProps {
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
}

function LimitNotice({ message }: { message: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="text-body-sm text-text-danger">
      {message}
    </p>
  );
}

function BoardDeleteDialog({
  deleting,
  onCancel,
  onConfirm,
}: {
  deleting: DeleteTarget | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <QaTcDeleteDialog
      kind={deleting ? deleting.kind : null}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

function BoardGrid({
  sheet,
  content,
  origin,
  onNotice,
  readOnly,
  peers,
  actions,
  onLocate,
  onDelete,
}: Omit<Parameters<typeof QaTcGrid>[0], 'key'>) {
  return (
    <QaTcGrid
      key={sheet.id}
      sheet={sheet}
      content={content}
      origin={origin}
      onNotice={onNotice}
      readOnly={readOnly}
      peers={peers}
      actions={actions}
      onLocate={onLocate}
      onDelete={onDelete}
    />
  );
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

function QaTcBoard(props: QaTcBoardProps) {
  const { content, doc, readOnly, connection, presence, awareness, origin } =
    props;
  const { loaded, pendingImport, onPendingImportDone } = props;
  const [activeId, setActiveId] = useState(content.sheets[0]?.id ?? '');
  const deletion = useBoardDeletion();
  const { deleting, setDeleting } = deletion;
  const [limitMessage, setLimitMessage] = useState<string | null>(null);
  const { peers, publish } = useQaTcSelection(awareness);
  const actions = useMemo(
    () => qaTcActions(doc, setLimitMessage, origin),
    [doc, origin],
  );
  const sheet =
    content.sheets.find((item) => item.id === activeId) ?? content.sheets[0];
  const confirmDelete = () => deletion.confirm(actions, sheet);
  const upload = (
    <QaTcXlsxUpload
      {...{ doc, content, actions, loaded, readOnly }}
      pending={pendingImport}
      onPendingDone={onPendingImportDone}
      onImported={setActiveId}
      onNotice={setLimitMessage}
    />
  );

  if (!sheet) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3">
      <QaTcToolbar
        {...{ upload, content, readOnly, peers, actions, presence, connection }}
        activeId={sheet.id}
        onSelect={setActiveId}
        onDelete={(sheetId) => setDeleting({ kind: 'sheet', itemId: sheetId })}
        onLocate={publish}
      />
      <LimitNotice message={limitMessage} />
      <BoardGrid
        {...{ sheet, content, origin, readOnly, peers, actions }}
        onNotice={setLimitMessage}
        onLocate={publish}
        onDelete={(kind, itemId) => setDeleting({ kind, itemId })}
      />
      <BoardDeleteDialog
        deleting={deleting}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

/** TC 협업 문서 연결과 시트 화면 */
export function QaTcEditor({
  ws,
  qaCaseId,
  readOnly,
  collabUrl,
  pendingImport = null,
  onPendingImportDone = () => undefined,
}: QaTcEditorProps) {
  const collab = useCollabDocument(qaTcCollabName(qaCaseId), collabUrl);
  const content = useDocSelector(collab.doc, projectQaTc);
  const scope = useRef<HTMLDivElement>(null);
  const origin = useDocUndo(collab.doc, scope);
  if (!collab.connection.loaded && content.sheets.length === 0) {
    return (
      <p className="py-10 text-center text-body-sm text-text-tertiary">
        TC를 불러오는 중
      </p>
    );
  }
  if (collab.connection.denied !== null && content.sheets.length === 0) {
    return (
      <p
        role="alert"
        className="py-10 text-center text-body-sm text-text-danger"
      >
        TC 문서에 연결할 수 없습니다. 접근 권한을 확인해 주세요.
      </p>
    );
  }
  return (
    <div ref={scope}>
      <QaTcMentionProvider ws={ws} content={content}>
        <QaTcBoard
          origin={origin}
          content={content}
          doc={collab.doc}
          readOnly={readOnly}
          connection={collab.connection}
          presence={collab.presence.others}
          awareness={collab.awareness}
          loaded={collab.connection.loaded}
          pendingImport={pendingImport}
          onPendingImportDone={onPendingImportDone}
        />
      </QaTcMentionProvider>
    </div>
  );
}
