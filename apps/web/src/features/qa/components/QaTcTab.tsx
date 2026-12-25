import { useState, type RefObject } from 'react';
import { QaTcEditor } from '@/features/qa/components/QaTcEditor';
import { QaTcEmptyUpload } from '@/features/qa/components/QaTcEmptyUpload';
import type { QaTcXlsxPending } from '@/features/qa/hooks/use-qa-tc-xlsx';
import { useCanEditQa } from '@/features/qa/hooks/use-can-edit-qa';
import {
  useCreateQaTcWorkbook,
  useQaTcWorkbook,
} from '@/features/qa/hooks/use-qa-tc-workbook';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';

export interface QaTcTabProps {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  qaCaseId: string;
  qaCaseSeq?: number;
  collabUrl?: string;
  /** 테스트에서 읽기 전용 지정 */
  readOnly?: boolean;
  panelSheet?: string;
  panelRow?: string;
  undoScope?: RefObject<HTMLDivElement | null>;
  onOpenPanel?: (sheetId: string, rowId: string) => void;
  onClosePanel?: () => void;
}

function isMissing(error: unknown): boolean {
  return error instanceof ApiError && error.status === HttpStatus.NotFound;
}

export function QaTcTab({
  ws,
  projectKey,
  projectId,
  qaCaseId,
  qaCaseSeq,
  collabUrl,
  readOnly,
  panelSheet,
  panelRow,
  undoScope,
  onOpenPanel,
  onClosePanel,
}: QaTcTabProps) {
  const canEdit = useCanEditQa(ws);
  const editable = readOnly === undefined ? canEdit : !readOnly;
  const workbook = useQaTcWorkbook(ws, projectKey, projectId, qaCaseId);
  const create = useCreateQaTcWorkbook(ws, projectKey, projectId, qaCaseId);
  const [pendingImport, setPendingImport] = useState<QaTcXlsxPending | null>(
    null,
  );

  const blocked = tabFallback({
    workbook,
    create,
    editable,
    onImport: setPendingImport,
  });
  if (blocked) {
    return blocked;
  }
  return (
    <QaTcEditor
      ws={ws}
      projectKey={projectKey}
      qaCaseId={qaCaseId}
      qaCaseSeq={qaCaseSeq}
      readOnly={!editable}
      collabUrl={collabUrl}
      pendingImport={pendingImport}
      onPendingImportDone={() => setPendingImport(null)}
      panelSheet={panelSheet}
      panelRow={panelRow}
      undoScope={undoScope}
      onOpenPanel={onOpenPanel}
      onClosePanel={onClosePanel}
    />
  );
}

function tabFallback({
  workbook,
  create,
  editable,
  onImport,
}: {
  workbook: ReturnType<typeof useQaTcWorkbook>;
  create: ReturnType<typeof useCreateQaTcWorkbook>;
  editable: boolean;
  onImport: (pending: QaTcXlsxPending) => void;
}) {
  if (workbook.isPending) {
    return (
      <p className="py-10 text-center text-body-sm text-text-tertiary">
        TC를 불러오는 중
      </p>
    );
  }
  if (workbook.isError && isMissing(workbook.error)) {
    return (
      <QaTcEmptyUpload
        editable={editable}
        pending={create.isPending}
        error={
          create.isError
            ? errorMessage(create.error, 'TC를 만들지 못했습니다.')
            : null
        }
        onCreate={() => create.mutate()}
        create={() => create.mutateAsync()}
        onImport={onImport}
      />
    );
  }
  // 다시 읽기만 실패하면 열어 둔 시트 유지
  if (workbook.isError && !workbook.data) {
    return (
      <p
        role="alert"
        className="py-10 text-center text-body-sm text-text-danger"
      >
        {errorMessage(workbook.error, 'TC를 불러오지 못했습니다.')}
      </p>
    );
  }
  return null;
}
