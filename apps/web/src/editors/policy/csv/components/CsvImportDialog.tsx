import { POLICY_ROW_LIMIT } from '@polaris/schema';
import type * as Y from 'yjs';
import { CsvImportOptions } from '@/editors/policy/csv/components/CsvImportOptions';
import { CsvImportSummary } from '@/editors/policy/csv/components/CsvImportSummary';
import { CsvPreviewTable } from '@/editors/policy/csv/components/CsvPreviewTable';
import type { PickedCsv } from '@/editors/policy/csv/lib/read-csv-file';
import { useCsvImportPlan } from '@/editors/policy/csv/hooks/use-csv-import-plan';
import type { TablePlacement } from '@/editors/policy/hooks/use-table-placement';
import { formatCount } from '@/shared/number-format';
import type { UndoOrigin } from '@/shared/undo';
import { Button, Dialog } from '@/ui';

export interface CsvImportDialogProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  csv: PickedCsv;
  placement: TablePlacement;
  onClose: () => void;
}

const LIMIT_TEXT = `정책 행은 문서당 ${formatCount(POLICY_ROW_LIMIT)}개까지라 가져올 수 없습니다. 행을 줄여 주세요.`;

/** CSV 가져오기 미리보기(POL-10). 그림이 없어 디자인 시스템 Dialog로 그린다(R-6) */
export function CsvImportDialog({
  doc,
  undoOrigin,
  csv,
  placement,
  onClose,
}: CsvImportDialogProps) {
  const plan = useCsvImportPlan(doc, undoOrigin, csv, placement);
  const submit = () => {
    if (plan.apply()) {
      onClose();
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      size="large"
      title="CSV 가져오기"
      description="정책 코드가 겹치는 행은 건너뛰거나 덮어씁니다."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button disabled={!plan.canImport} onClick={submit}>
            가져오기
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <CsvImportOptions doc={doc} plan={plan} />
        <CsvImportSummary plan={plan} />
        <CsvPreviewTable plan={plan} />
        {plan.overLimit && (
          <p role="alert" className="text-body-sm text-text-danger">
            {LIMIT_TEXT}
          </p>
        )}
      </div>
    </Dialog>
  );
}
