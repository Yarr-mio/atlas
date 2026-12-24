import { projectQaTc, upgradeQaTcDoc } from '@polaris/doc-model';
import { qaTcCollabName } from '@polaris/schema';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { useDocUndo } from '@/shared/undo';
import { QaTcBoard } from '@/features/qa/components/QaTcBoard';
import type { QaTcXlsxPending } from '@/features/qa/hooks/use-qa-tc-xlsx';
import { QaTcMentionProvider } from '@/features/qa/components/QaTcMentionMembers';
import { useCollabDocument, useDocSelector } from '@/shared/collab';

export interface QaTcEditorProps {
  ws?: string;
  projectKey?: string;
  qaCaseId: string;
  qaCaseSeq?: number;
  readOnly: boolean;
  collabUrl?: string;
  /** 빈 상태에서 고른 xlsx 가져오기 */
  pendingImport?: QaTcXlsxPending | null;
  onPendingImportDone?: () => void;
  panelSheet?: string;
  panelRow?: string;
  onOpenPanel?: (sheetId: string, rowId: string) => void;
  onClosePanel?: () => void;
  undoScope?: RefObject<HTMLDivElement | null>;
}

function usePanelState(props: QaTcEditorProps) {
  const [local, setLocal] = useState<{ sheet: string; row: string } | null>(
    null,
  );
  const controlled = props.onOpenPanel !== undefined;
  return {
    sheet: controlled ? props.panelSheet : local?.sheet,
    row: controlled ? props.panelRow : local?.row,
    open: (sheetId: string, rowId: string) => {
      if (controlled) {
        props.onOpenPanel?.(sheetId, rowId);
        return;
      }
      setLocal({ sheet: sheetId, row: rowId });
    },
    close: () => {
      if (controlled) {
        props.onClosePanel?.();
        return;
      }
      setLocal(null);
    },
  };
}

/** TC 협업 문서 연결과 시트 화면 */
export function QaTcEditor(props: QaTcEditorProps) {
  const {
    ws,
    qaCaseId,
    readOnly,
    collabUrl,
    pendingImport = null,
    onPendingImportDone = () => undefined,
    undoScope,
  } = props;
  const collab = useCollabDocument(qaTcCollabName(qaCaseId), collabUrl);
  const content = useDocSelector(collab.doc, projectQaTc);
  const localScope = useRef<HTMLDivElement>(null);
  const origin = useDocUndo(collab.doc, undoScope ?? localScope);
  const panel = usePanelState(props);
  useEffect(() => {
    if (!readOnly && collab.connection.loaded) {
      upgradeQaTcDoc(collab.doc, origin);
    }
  }, [collab.connection.loaded, collab.doc, origin, readOnly]);
  const blocked = editorFallback(collab.connection, content.sheets.length);
  if (blocked) {
    return blocked;
  }
  return (
    <div ref={undoScope ? undefined : localScope}>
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
          panelSheet={panel.sheet}
          panelRow={panel.row}
          onOpenPanel={panel.open}
          onClosePanel={panel.close}
          ws={ws}
          projectKey={props.projectKey}
          qaCaseId={qaCaseId}
          qaCaseSeq={props.qaCaseSeq}
        />
      </QaTcMentionProvider>
    </div>
  );
}

function editorFallback(
  connection: { loaded: boolean; denied: unknown },
  sheetCount: number,
) {
  if (!connection.loaded && sheetCount === 0) {
    return (
      <p className="py-10 text-center text-body-sm text-text-tertiary">
        TC를 불러오는 중
      </p>
    );
  }
  if (connection.denied !== null && sheetCount === 0) {
    return (
      <p
        role="alert"
        className="py-10 text-center text-body-sm text-text-danger"
      >
        TC 문서에 연결할 수 없습니다. 접근 권한을 확인해 주세요.
      </p>
    );
  }
  return null;
}
