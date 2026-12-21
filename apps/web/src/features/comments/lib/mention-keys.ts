const Key = {
  Down: 'ArrowDown',
  Up: 'ArrowUp',
  Enter: 'Enter',
  Escape: 'Escape',
} as const;
const STEP: Readonly<Record<string, number>> = { [Key.Down]: 1, [Key.Up]: -1 };

export const MentionKey = {
  Move: 'move',
  Pick: 'pick',
  Close: 'close',
  Submit: 'submit',
} as const;
export type MentionKey = (typeof MentionKey)[keyof typeof MentionKey];

export interface MentionKeyAction {
  name: MentionKey;
  /** Move일 때 ↑ -1 · ↓ +1 */
  step: number;
}

interface KeyLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
}

/** 후보가 떠 있으면 ↑↓ · Enter · Esc를 먼저 받는다. ⌘Enter는 보내기. 그 밖은 null */
export function mentionKeyAction(
  event: KeyLike,
  listOpen: boolean,
): MentionKeyAction | null {
  const step = STEP[event.key];
  if (listOpen && step !== undefined) {
    return { name: MentionKey.Move, step };
  }
  if (listOpen && event.key === Key.Enter) {
    return { name: MentionKey.Pick, step: 0 };
  }
  if (listOpen && event.key === Key.Escape) {
    return { name: MentionKey.Close, step: 0 };
  }
  return event.key === Key.Enter && (event.metaKey || event.ctrlKey)
    ? { name: MentionKey.Submit, step: 0 }
    : null;
}

export interface MentionKeyHandlers {
  move: (step: number) => void;
  pick: () => void;
  close: () => void;
  submit: () => void;
}

/** 키 하나를 처리한다. 후보 닫기(Esc)는 창 닫기로 번지지 않게 막고, 나머지는 기본 동작을 막는다 */
export function handleMentionKey(
  event: KeyLike & { preventDefault: () => void; stopPropagation: () => void },
  candidateCount: number,
  handlers: MentionKeyHandlers,
): void {
  const action = mentionKeyAction(event, candidateCount > 0);
  if (!action) {
    return;
  }
  if (action.name === MentionKey.Close) {
    event.stopPropagation();
  } else {
    event.preventDefault();
  }
  const run: Record<MentionKey, () => void> = {
    [MentionKey.Move]: () => handlers.move(action.step),
    [MentionKey.Pick]: handlers.pick,
    [MentionKey.Close]: handlers.close,
    [MentionKey.Submit]: handlers.submit,
  };
  run[action.name]();
}
