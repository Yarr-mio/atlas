import { useState } from 'react';
import { Button, Dialog, TextArea } from '@/ui';

export function QaBugNeedsReproDialog({
  open,
  pending,
  onClose,
  onSubmit,
}: {
  open: boolean;
  pending: boolean;
  onClose: () => void;
  onSubmit: (memo: string) => void;
}) {
  const [memo, setMemo] = useState('');
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="재현 필요로 돌려보내기"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button
            disabled={pending || memo.trim() === ''}
            onClick={() => onSubmit(memo.trim())}
          >
            돌려보내기
          </Button>
        </>
      }
    >
      <TextArea
        label="필요한 것"
        value={memo}
        onChange={(event) => setMemo(event.currentTarget.value)}
      />
    </Dialog>
  );
}
