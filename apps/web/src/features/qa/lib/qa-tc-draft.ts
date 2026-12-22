export interface QaTcDraft {
  value: string;
  composing: boolean;
  /** 조합 시작 시점의 입력값 */
  compositionStart: string;
}

export function initialDraft(value: string): QaTcDraft {
  return { value, composing: false, compositionStart: value };
}

/** 조합 중이 아니면 원격 값을 표시에 반영 */
export function applyRemoteValue(draft: QaTcDraft, remote: string): QaTcDraft {
  if (draft.composing || draft.value === remote) {
    return draft;
  }
  return { ...draft, value: remote };
}

export function startComposition(draft: QaTcDraft): QaTcDraft {
  return { ...draft, composing: true, compositionStart: draft.value };
}

export interface CompositionEnd {
  draft: QaTcDraft;
  /** 협업 문서에 쓸 값, 쓰지 않으면 null */
  write: string | null;
}

/** 조합 종료, 조합 중 값이 바뀌지 않았으면 쓰지 않고 현재 원격 값 표시 */
export function endComposition(
  draft: QaTcDraft,
  value: string,
  remote: string,
): CompositionEnd {
  const changed = value !== draft.compositionStart;
  if (!changed) {
    return {
      draft: { value: remote, composing: false, compositionStart: remote },
      write: null,
    };
  }
  return {
    draft: { value, composing: false, compositionStart: value },
    write: value === remote ? null : value,
  };
}

/** blur 시 문서 값과 다를 때만 쓰기 */
export function blurWrite(value: string, remote: string): string | null {
  return value === remote ? null : value;
}
