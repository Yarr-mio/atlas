import type { FixedDocEdit } from '@polaris/doc-model';
import { type KeyboardEvent, useState } from 'react';
import { isComposingKey } from '@/shared/composing-key';

const COMMIT_KEY = 'Enter';
const CANCEL_KEY = 'Escape';

/** 다 적은 뒤(Enter · 포커스 잃음) 쓰는 칸의 초안. 거부되면 초안과 까닭이 남고, Esc면 원래 값으로 돌아간다 */
export function useNameDraft(
  value: string,
  onCommit: (text: string) => FixedDocEdit,
) {
  const [draft, setDraft] = useState<string>();
  const [rejected, setRejected] = useState<FixedDocEdit>();

  const reset = () => {
    setDraft(undefined);
    setRejected(undefined);
  };
  const change = (text: string) => {
    setDraft(text);
    setRejected(undefined);
  };
  const commit = () => {
    if (draft === undefined || draft.trim() === value) {
      reset();
      return;
    }
    const edit = onCommit(draft);
    if (edit.ok) {
      reset();
    } else {
      setRejected(edit);
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isComposingKey(event)) {
      return;
    }
    if (event.key === COMMIT_KEY) {
      event.preventDefault();
      commit();
    } else if (event.key === CANCEL_KEY && draft !== undefined) {
      event.stopPropagation();
      reset();
    }
  };
  return { text: draft ?? value, rejected, change, commit, reset, onKeyDown };
}
