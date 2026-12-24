import type { FixedDocEdit } from '@polaris/doc-model';
import { type FormEvent, type ReactNode, useId, useState } from 'react';
import { OpenExisting } from '@/editors/api-spec/components/OpenExisting';
import { editError } from '@/editors/api-spec/lib/api-labels';
import { Button, Dialog, Input } from '@/ui';

export interface AddItemDialogProps {
  title: string;
  nameLabel: string;
  placeholder: string;
  /** 이름이 받는 모양 */
  rule: string;
  /** 이름 앞에 고를 것(메서드 · 종류 · 상태 번호) */
  extra: ReactNode;
  /** 만들고 결과를 돌려준다 */
  onAdd: (name: string) => FixedDocEdit;
  /** 만든 항목, 또는 이름이 겹친 기존 항목을 연다 */
  onOpen: (itemId: string) => void;
  onClose: () => void;
}

const NAME_FIELD = 'name';

/** 창이 열릴 때 닫기 버튼이 아니라 이름 칸에 포커스가 가게 한다. React의 autoFocus는 모달이 열리기 전에 끝난다 */
function focusNameOnOpen(form: HTMLFormElement | null) {
  form?.querySelector(`[name="${NAME_FIELD}"]`)?.setAttribute('autofocus', '');
}

function AddItemForm({
  id: formId,
  nameLabel,
  placeholder,
  rule,
  extra,
  onAdd,
  onOpen,
  onClose,
}: Omit<AddItemDialogProps, 'title'> & { id: string }) {
  const [name, setName] = useState('');
  const [rejected, setRejected] = useState<FixedDocEdit>();
  const openItem = (id: string) => {
    onOpen(id);
    onClose();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const edit = onAdd(name);
    if (edit.ok) {
      openItem(edit.id);
    } else {
      setRejected(edit);
    }
  };
  return (
    <form
      ref={focusNameOnOpen}
      id={formId}
      onSubmit={submit}
      className="flex flex-col gap-4"
    >
      {extra}
      <Input
        label={nameLabel}
        placeholder={placeholder}
        value={name}
        name={NAME_FIELD}
        spellCheck={false}
        onChange={(event) => {
          setName(event.target.value);
          setRejected(undefined);
        }}
        error={rejected && editError(rejected, rule)}
      />
      {rejected && (
        <span className="-mt-2 text-body-sm empty:hidden">
          <OpenExisting edit={rejected} onOpen={openItem} />
        </span>
      )}
    </form>
  );
}

/** 새 엔드포인트 · 공용 스키마 · 에러 코드. 이미 있는 이름이면 만들지 않고 그 항목으로 안내한다(AC-CM-03) */
export function AddItemDialog({ title, onClose, ...form }: AddItemDialogProps) {
  const formId = useId();
  return (
    <Dialog
      open
      onClose={onClose}
      size="small"
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            취소
          </Button>
          <Button type="submit" form={formId}>
            만들기
          </Button>
        </>
      }
    >
      <AddItemForm {...form} id={formId} onClose={onClose} />
    </Dialog>
  );
}
