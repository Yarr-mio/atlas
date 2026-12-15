import type { RefObject } from 'react';
import type * as Y from 'yjs';
import { CSV_ACCEPT } from '@/editors/policy/csv/lib/csv-config';
import { CsvImportDialog } from '@/editors/policy/csv/components/CsvImportDialog';
import { useCsvFile } from '@/editors/policy/csv/hooks/use-csv-file';
import type { TablePlacement } from '@/editors/policy/hooks/use-table-placement';
import type { UndoOrigin } from '@/shared/undo';
import { Toast } from '@/ui';

export interface CsvImportProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 도구 모음 · 빈 문서 카드의 `CSV 가져오기`가 누르는 파일 칸 */
  inputRef: RefObject<HTMLInputElement | null>;
  /** 새 표로 가져올 때 자리 · 화면 이동 */
  placement: TablePlacement;
}

/** `CSV 가져오기`(POL-10)의 숨은 파일 칸 · 크기 안내 · 미리보기 창 */
export function CsvImport({
  doc,
  undoOrigin,
  inputRef,
  placement,
}: CsvImportProps) {
  const { onPicked, csv, close, message, clearMessage } = useCsvFile();
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={CSV_ACCEPT}
        aria-label="CSV 파일"
        className="hidden"
        onChange={(event) => {
          void onPicked(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      {message && (
        <div className="fixed bottom-6 left-1/2 z-20 -translate-x-1/2">
          <Toast tone="danger" onDismiss={clearMessage}>
            {message}
          </Toast>
        </div>
      )}
      {csv && (
        <CsvImportDialog
          doc={doc}
          undoOrigin={undoOrigin}
          csv={csv}
          placement={placement}
          onClose={close}
        />
      )}
    </>
  );
}
