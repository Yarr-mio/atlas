import { type KeyboardEvent, useRef, useState } from 'react';
import { isComposingKey } from '@/shared/composing-key';
import { undoActionOf } from '@/shared/undo';

const ENTER = 'Enter';
const ESCAPE = 'Escape';

export interface DraftInput {
  /** 문서의 값. 고치지 않는 동안에는 팀원의 변경이 그대로 보인다 */
  value: string;
  /** 문서에 쓴다. 거부되면 안내 문구를 돌려준다 */
  commit: (text: string) => string | null;
  /** 저장했거나 취소했다 */
  onDone?: () => void;
  /** 여러 줄 칸: Enter는 줄바꿈이고 다른 곳을 누르면 저장한다 */
  multiline?: boolean;
  /** 칸을 찾는 이름(cellName). 비밀 값 경고의 `보기`가 이 칸으로 온다 */
  cell?: string;
}

type DraftElement = HTMLInputElement | HTMLTextAreaElement;
type DraftChange = { currentTarget: { value: string } };

/**
 * 검사를 거쳐 저장하는 칸: Enter · 다른 곳 누르기로 저장, Esc로 취소. 거부되면 쓰던 글을 남기고 까닭을 보인다.
 * 쓰는 동안 ⌘Z는 쓰던 글을, Enter로 저장한 뒤에는 칸에서 나와 문서를 되돌린다
 */
export function useDraft({
  value,
  commit,
  onDone,
  multiline = false,
  cell,
}: DraftInput) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Enter로 이미 저장해, 칸에서 나올 때 다시 저장하지 않는다 */
  const saved = useRef(false);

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
    return problem === null;
  };
  const saveOnEnter = (input: DraftElement) => {
    if (save()) {
      saved.current = true;
      input.blur();
      saved.current = false;
    }
  };
  const onKeyDown = (event: KeyboardEvent<DraftElement>) => {
    if (isComposingKey(event)) {
      return;
    }
    if (draft !== null && undoActionOf(event.nativeEvent) !== null) {
      event.stopPropagation();
    } else if (event.key === ENTER && !multiline) {
      event.preventDefault();
      saveOnEnter(event.currentTarget);
    } else if (event.key === ESCAPE) {
      event.stopPropagation();
      close();
    }
  };
  return {
    error,
    field: {
      'data-cell': cell,
      value: draft ?? value,
      onChange: (event: DraftChange) => setDraft(event.currentTarget.value),
      onBlur: () => {
        if (!saved.current) {
          save();
        }
      },
      onKeyDown,
    },
  };
}
