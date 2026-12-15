import { type FormEvent, useState } from 'react';
import { Button, Dialog, Input } from '@/ui';

export interface AddTableDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (title: string) => void;
}

const FORM_ID = 'policy-add-table';

function TitleField({ onSubmit }: Pick<AddTableDialogProps, 'onSubmit'>) {
  const [title, setTitle] = useState('');
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (trimmed) {
      onSubmit(trimmed);
    }
  };
  return (
    <form id={FORM_ID} onSubmit={handleSubmit}>
      <Input
        label="표 이름"
        autoFocus
        value={title}
        placeholder="예: 회원 정책"
        onChange={(event) => setTitle(event.currentTarget.value)}
      />
    </form>
  );
}

/** `표 추가`(POL-2): 표 이름을 받는다 */
export function AddTableDialog({
  open,
  onClose,
  onSubmit,
}: AddTableDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="small"
      title="표 추가"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" form={FORM_ID}>
            추가
          </Button>
        </>
      }
    >
      {open && <TitleField onSubmit={onSubmit} />}
    </Dialog>
  );
}
