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
  shiftKey: boolean;
}

/** 후보 목록이 떠 있을 때 Enter · Esc */
const LIST_KEY: Readonly<Record<string, MentionKey>> = {
  [Key.Enter]: MentionKey.Pick,
  [Key.Escape]: MentionKey.Close,
};

/** 보내기 Enter: 캔버스 핀은 Enter(Shift+Enter는 줄바꿈), 나머지는 ⌘Enter */
function sendsOnEnter(event: KeyLike, enterSends: boolean): boolean {
  return enterSends ? !event.shiftKey : event.metaKey || event.ctrlKey;
}

/** 후보가 떠 있으면 ↑↓ · Enter · Esc를 먼저 받는다. 그다음 보내기 Enter. 그 밖은 null */
export function mentionKeyAction(
  event: KeyLike,
  listOpen: boolean,
  enterSends = false,
): MentionKeyAction | null {
  const step = STEP[event.key];
  const listKey = LIST_KEY[event.key];
  if (listOpen && step !== undefined) {
    return { name: MentionKey.Move, step };
  }
  if (listOpen && listKey) {
    return { name: listKey, step: 0 };
  }
  return event.key === Key.Enter && sendsOnEnter(event, enterSends)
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
  enterSends: boolean,
  handlers: MentionKeyHandlers,
): void {
  const action = mentionKeyAction(event, candidateCount > 0, enterSends);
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
