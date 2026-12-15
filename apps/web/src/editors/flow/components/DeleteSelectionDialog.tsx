import { useState } from 'react';
import { Button, Dialog } from '@/ui';

export interface DeleteSelectionDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (skipNextTime: boolean) => void;
}

/** 선택 삭제 확인(FL-11). 붙은 연결선도 함께 지우고, 연결된 원본 화면은 남는다 */
export function DeleteSelectionDialog({
  open,
  onClose,
  onConfirm,
}: DeleteSelectionDialogProps) {
  const [skip, setSkip] = useState(false);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="small"
      title="선택 삭제"
      description="고른 항목과 그 단계에 붙은 연결선을 삭제합니다. 연결된 원본 화면은 유지됩니다."
      footer={
        <>
          <label className="mr-auto flex items-center gap-2 text-body-sm text-text">
            <input
              type="checkbox"
              className="size-4 accent-accent"
              checked={skip}
              onChange={(event) => setSkip(event.currentTarget.checked)}
            />
            다시는 묻지 않기
          </label>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button variant="danger" onClick={() => onConfirm(skip)}>
            삭제
          </Button>
        </>
      }
    />
  );
}
