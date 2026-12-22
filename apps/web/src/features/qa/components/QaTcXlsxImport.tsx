import type { QaTcSheet } from '@polaris/schema';
import { Upload } from 'lucide-react';
import { useState } from 'react';
import { QaTcXlsxDialog } from '@/features/qa/components/QaTcXlsxDialog';
import { useQaTcXlsx } from '@/features/qa/hooks/use-qa-tc-xlsx';
import { QA_TC_XLSX_ACCEPT } from '@/features/qa/lib/qa-tc-xlsx-file';
import { Button, FilePicker } from '@/ui';

export interface QaTcXlsxImportProps {
  variant?: 'ghost' | 'secondary';
  limitProblem: (sheets: readonly QaTcSheet[]) => string | null;
  pending?: boolean;
  /** 가져오기 적용, 실패하면 오류 문구 반환 */
  onApply: (sheets: QaTcSheet[]) => Promise<string | null> | string | null;
}

/** xlsx 업로드 버튼, 파일 선택, 미리보기 */
export function QaTcXlsxImport({
  variant = 'ghost',
  limitProblem,
  pending = false,
  onApply,
}: QaTcXlsxImportProps) {
  const xlsx = useQaTcXlsx();
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const apply = async (sheets: QaTcSheet[]) => {
    setApplying(true);
    setApplyError(null);
    const error = await onApply(sheets);
    setApplying(false);
    if (error) {
      setApplyError(error);
      return;
    }
    xlsx.close();
  };
  return (
    <>
      <Button
        variant={variant}
        size="sm"
        leadingIcon={<Upload aria-hidden />}
        disabled={xlsx.reading}
        onClick={xlsx.open}
      >
        xlsx 업로드
      </Button>
      <FilePicker
        inputRef={xlsx.inputRef}
        label="xlsx 파일"
        accept={QA_TC_XLSX_ACCEPT}
        onPicked={(files) => {
          setApplyError(null);
          void xlsx.onPicked(files[0]);
        }}
        message={xlsx.message}
        onDismiss={xlsx.clearMessage}
      />
      {xlsx.picked && (
        <QaTcXlsxDialog
          key={xlsx.picked.name}
          xlsx={xlsx}
          limitProblem={limitProblem}
          applyError={applyError}
          pending={pending || applying}
          onApply={(sheets) => void apply(sheets)}
        />
      )}
    </>
  );
}
