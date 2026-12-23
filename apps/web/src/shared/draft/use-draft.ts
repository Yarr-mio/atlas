import { type KeyboardEvent, useState } from 'react';
import { isComposingKey } from '@/shared/composing-key';

const ENTER = 'Enter';
const ESCAPE = 'Escape';

export interface DraftInput {
  /** 문서의 값. 고치지 않는 동안에는 팀원의 변경이 그대로 보인다 */
  value: string;
  /** 문서에 쓴다. 거부되면 안내 문구를 돌려준다 */
  commit: (text: string) => string | null;
  /** 저장했거나 취소했다 */
  onDone?: () => void;
}

/** 검사를 거쳐 저장하는 칸: Enter · 다른 곳 누르기로 저장, Esc로 취소. 거부되면 쓰던 글을 남기고 까닭을 보인다 */
export function useDraft({ value, commit, onDone }: DraftInput) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setDraft(null);
    setError(null);
    onDone?.();
  };
  const save = () => {
    const problem = draft === null || draft === value ? null : commit(draft);
    if (problem === null) {
      close();
    } else {
      setError(problem);
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isComposingKey(event)) {
      return;
    }
    if (event.key === ENTER) {
      event.preventDefault();
      save();
    } else if (event.key === ESCAPE) {
      event.stopPropagation();
      close();
    }
  };
  return {
    error,
    field: {
      value: draft ?? value,
      onChange: (event: { currentTarget: { value: string } }) =>
        setDraft(event.currentTarget.value),
      onBlur: save,
      onKeyDown,
    },
  };
}
