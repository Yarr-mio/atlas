import { type FormEvent, useId, useState } from 'react';
import {
  AddScreenFields,
  type ScreenDraft,
} from '@/editors/storyboard/components/AddScreenFields';
import type { NewScreen } from '@/editors/storyboard/hooks/use-add-screen';
import {
  DEFAULT_SCREEN_SIZE,
  screenSize,
} from '@/editors/storyboard/lib/screen-sizes';
import { Button, Dialog } from '@/ui';

export interface AddScreenDialogProps {
  open: boolean;
  onClose: () => void;
  onAdd: (screen: NewScreen) => void;
}

const EMPTY: ScreenDraft = {
  name: '',
  size: DEFAULT_SCREEN_SIZE,
  screenId: '',
  screenPath: '',
};

/**
 * 화면 추가 창(SB-7 · C07): 화면 이름(필수, 비면 버튼 꺼짐) · 프레임 크기(기본 모바일 390×844) · 화면 ID ·
 * 화면 경로(선택). 만들면 닫고 화면은 옮기지 않는다
 */
export function AddScreenDialog({
  open,
  onClose,
  onAdd,
}: AddScreenDialogProps) {
  const formId = useId();
  const [draft, setDraft] = useState(EMPTY);
  const name = draft.name.trim();
  const close = () => {
    setDraft(EMPTY);
    onClose();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name !== '') {
      onAdd({
        name,
        preset: screenSize(draft.size),
        screenId: draft.screenId.trim(),
        screenPath: draft.screenPath.trim(),
      });
      close();
    }
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title="화면 추가"
      description="스토리보드에 화면 카드가 생기고, 디자인 캔버스에 같은 크기의 프레임이 생깁니다."
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            취소
          </Button>
          <Button type="submit" form={formId} disabled={name === ''}>
            화면 추가
          </Button>
        </>
      }
    >
      <form id={formId} className="flex flex-col gap-4" onSubmit={submit}>
        <AddScreenFields draft={draft} onChange={setDraft} />
      </form>
    </Dialog>
  );
}
