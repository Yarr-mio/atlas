import { projectQaTc } from '@polaris/doc-model';
import { qaTcCollabName, type QaTcContent } from '@polaris/schema';
import { useCallback, useMemo, useState } from 'react';
import {
  QaTcDeleteDialog,
  type QaTcDeleteKind,
} from '@/features/qa/components/QaTcDeleteDialog';
import { QaTcGrid } from '@/features/qa/components/QaTcGrid';
import { QaTcSheets } from '@/features/qa/components/QaTcSheets';
import { QaTcStatus } from '@/features/qa/components/QaTcStatus';
import { useQaTcSelection } from '@/features/qa/hooks/use-qa-tc-selection';
import { qaTcActions } from '@/features/qa/lib/qa-tc-commands';
import { PresenceAvatars } from '@/features/document-presence';
import { useCollabDocument, useDocSelector } from '@/shared/collab';

export interface QaTcEditorProps {
  qaCaseId: string;
  readOnly: boolean;
  collabUrl?: string;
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
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <QaTcSheets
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
}

function QaTcBoard({
  content,
  doc,
  readOnly,
  connection,
  presence,
  awareness,
}: QaTcBoardProps) {
  const [activeId, setActiveId] = useState(content.sheets[0]?.id ?? '');
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const [limitMessage, setLimitMessage] = useState<string | null>(null);
  const { peers, publish } = useQaTcSelection(awareness);
  const actions = useMemo(() => qaTcActions(doc, setLimitMessage), [doc]);
  const sheet =
    content.sheets.find((item) => item.id === activeId) ?? content.sheets[0];
  const confirmDelete = useCallback(() => {
    if (deleting && sheet) {
      actions.remove(sheet.id, deleting.itemId, deleting.kind);
    }
    setDeleting(null);
  }, [actions, deleting, sheet]);

  if (!sheet) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3">
      <QaTcToolbar
        content={content}
        activeId={sheet.id}
        readOnly={readOnly}
        peers={peers}
        actions={actions}
        presence={presence}
        connection={connection}
        onSelect={setActiveId}
        onDelete={(sheetId) => setDeleting({ kind: 'sheet', itemId: sheetId })}
        onLocate={publish}
      />
      {limitMessage && (
        <p role="alert" className="text-body-sm text-text-danger">
          {limitMessage}
        </p>
      )}
      <QaTcGrid
        sheet={sheet}
        readOnly={readOnly}
        peers={peers}
        actions={actions}
        onLocate={publish}
        onDelete={(kind, itemId) => setDeleting({ kind, itemId })}
      />
      <QaTcDeleteDialog
        kind={deleting ? deleting.kind : null}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

/** TC 협업 문서 연결과 시트 화면 */
export function QaTcEditor({ qaCaseId, readOnly, collabUrl }: QaTcEditorProps) {
  const collab = useCollabDocument(qaTcCollabName(qaCaseId), collabUrl);
  const content = useDocSelector(collab.doc, projectQaTc);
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
    <QaTcBoard
      content={content}
      doc={collab.doc}
      readOnly={readOnly}
      connection={collab.connection}
      presence={collab.presence.others}
      awareness={collab.awareness}
    />
  );
}
