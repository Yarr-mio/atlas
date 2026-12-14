import { Button, Dialog } from '@/ui';

export interface DeleteTableDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/** 표 삭제 확인(POL-13). 언제나 묻는다 */
export function DeleteTableDialog({
  open,
  onClose,
  onConfirm,
}: DeleteTableDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="small"
      title="표 삭제"
      description="이 표의 정책 행과 연결선을 함께 삭제합니다."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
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
