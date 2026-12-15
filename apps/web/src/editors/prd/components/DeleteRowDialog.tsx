import { Button, Dialog } from '@/ui';

export interface DeleteRowDialogProps {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** 행 끝 `×`의 확인(PRD-10): `삭제` / `취소` */
export function DeleteRowDialog({
  open,
  onConfirm,
  onCancel,
}: DeleteRowDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      size="small"
      title="행을 삭제할까요?"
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
