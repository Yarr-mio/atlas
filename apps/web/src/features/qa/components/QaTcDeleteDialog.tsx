import { QaDialog } from '@/features/qa/components/QaDialog';
import { Button } from '@/ui';

export type QaTcDeleteKind = 'sheet' | 'row' | 'column';

const TITLE: Record<QaTcDeleteKind, string> = {
  sheet: '시트 삭제',
  row: '행 삭제',
  column: '열 삭제',
};

const DESCRIPTION: Record<QaTcDeleteKind, string> = {
  sheet: '이 시트와 시트의 행, 열을 삭제합니다.',
  row: '이 행과 행의 셀 내용을 삭제합니다.',
  column: '이 열과 열의 셀 내용을 삭제합니다.',
};

export interface QaTcDeleteDialogProps {
  kind: QaTcDeleteKind | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/** 시트, 행, 열 삭제 전 확인 */
export function QaTcDeleteDialog({
  kind,
  onCancel,
  onConfirm,
}: QaTcDeleteDialogProps) {
  const current = kind ?? 'row';
  return (
    <QaDialog
      open={kind !== null}
      onClose={onCancel}
      size="small"
      title={TITLE[current]}
      description={DESCRIPTION[current]}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            취소
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            삭제
          </Button>
        </>
      }
    />
  );
}
