import type { QaTcSheet } from '@polaris/schema';
import { QaTcXlsxPreview } from '@/features/qa/components/QaTcXlsxPreview';
import type { useQaTcXlsx } from '@/features/qa/hooks/use-qa-tc-xlsx';
import { Button, Dialog, Select } from '@/ui';

const ONE_ROW = '1';
const TWO_ROWS = '2';
const TWO_HEADER_ROWS = 2;
const HEADER_OPTIONS = [
  { value: ONE_ROW, label: '1줄' },
  { value: TWO_ROWS, label: '2줄' },
];

export interface QaTcXlsxDialogProps {
  xlsx: ReturnType<typeof useQaTcXlsx>;
  /** 현재 문서 기준 추가 상한 오류 */
  limitProblem: (sheets: readonly QaTcSheet[]) => string | null;
  applyError: string | null;
  pending: boolean;
  onApply: (sheets: QaTcSheet[]) => void;
}

/** xlsx 가져오기 미리보기, 머리글 줄 수 선택 */
export function QaTcXlsxDialog({
  xlsx,
  limitProblem,
  applyError,
  pending,
  onApply,
}: QaTcXlsxDialogProps) {
  const { picked, preview } = xlsx;
  if (!picked || !preview) {
    return null;
  }
  const sheets = preview.sheets.map((item) => item.sheet);
  const error =
    preview.error ??
    (sheets.length > 0 ? limitProblem(sheets) : null) ??
    applyError;
  return (
    <Dialog
      open
      onClose={xlsx.close}
      size="large"
      title="xlsx 업로드"
      description={`${picked.name} 내용을 새 시트로 추가합니다. 기존 시트는 바뀌지 않습니다.`}
      footer={
        <>
          <Button variant="secondary" onClick={xlsx.close}>
            취소
          </Button>
          <Button
            disabled={error !== null || pending || sheets.length === 0}
            onClick={() => onApply(sheets)}
          >
            가져오기
          </Button>
        </>
      }
    >
      <div className="flex max-h-[60vh] flex-col gap-4 overflow-auto">
        <Select
          label="머리글 줄 수"
          size="sm"
          className="w-32"
          value={String(xlsx.headerRows)}
          options={HEADER_OPTIONS}
          onChange={(value) =>
            xlsx.setHeaderRows(value === TWO_ROWS ? TWO_HEADER_ROWS : 1)
          }
        />
        <QaTcXlsxPreview sheets={preview.sheets} />
        {error && (
          <p role="alert" className="text-body-sm text-text-danger">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
