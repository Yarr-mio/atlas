import type { QaTcContent } from '@polaris/schema';
import { QaTcXlsxImport } from '@/features/qa/components/QaTcXlsxImport';
import { useQaTcXlsxApply } from '@/features/qa/hooks/use-qa-tc-xlsx-apply';
import type { QaTcXlsxPending } from '@/features/qa/hooks/use-qa-tc-xlsx';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import type { importQaTcSheets } from '@polaris/doc-model';

export interface QaTcXlsxUploadProps {
  doc: Parameters<typeof importQaTcSheets>[0];
  content: QaTcContent;
  actions: QaTcActions;
  loaded: boolean;
  readOnly: boolean;
  pending: QaTcXlsxPending | null;
  onPendingDone: () => void;
  onImported: (sheetId: string) => void;
  onNotice: (message: string | null) => void;
}

/** TC 편집 화면의 xlsx 업로드와 빈 상태 가져오기 적용 */
export function QaTcXlsxUpload(props: QaTcXlsxUploadProps) {
  const xlsx = useQaTcXlsxApply(props);
  if (props.readOnly) {
    return null;
  }
  return (
    <QaTcXlsxImport
      limitProblem={xlsx.limitProblem}
      pending={!props.loaded}
      onApply={xlsx.apply}
      variant="secondary"
    />
  );
}
