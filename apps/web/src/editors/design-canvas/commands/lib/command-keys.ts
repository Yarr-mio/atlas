/**
 * 단축키 하나: 물리 키 자리(event.code)와 바꿈 키. 한글 입력 상태여도 같은 자리 키로 받는다.
 * mod는 macOS ⌘, Windows · Linux Ctrl(둘 다 받는다)
 */
export interface KeyChord {
  readonly code: string;
  readonly mod?: boolean;
  readonly shift?: boolean;
  readonly alt?: boolean;
}

/** 바꿈 키 정확히 같고 같은 자리 키인지 */
export function chordMatches(event: KeyboardEvent, chord: KeyChord): boolean {
  return (
    event.code === chord.code &&
    (event.metaKey || event.ctrlKey) === (chord.mod ?? false) &&
    event.shiftKey === (chord.shift ?? false) &&
    event.altKey === (chord.alt ?? false)
  );
}

const MAC_PLATFORM = /mac|iphone|ipad/i;

/** 지금 운영체제가 macOS 계열인지(단축키 표 · 메뉴 글자) */
export function isMacPlatform(): boolean {
  return MAC_PLATFORM.test(navigator.platform || navigator.userAgent);
}

/** 키 자리 → 표에 쓰는 글자 */
const CODE_TEXT: Readonly<Record<string, string>> = {
  BracketRight: ']',
  BracketLeft: '[',
  Slash: '?',
  Equal: '+',
  Minus: '−',
  Backspace: '⌫',
  Delete: 'Del',
  F2: 'F2',
};
/** `?` 자리. 표에는 Shift 없이 `?`로 적는다 */
const QUESTION_CODE = 'Slash';
const LETTER = /^Key([A-Z])$/;
const DIGIT = /^Digit(\d)$/;

function codeText(code: string): string {
  return (
    CODE_TEXT[code] ?? LETTER.exec(code)?.[1] ?? DIGIT.exec(code)?.[1] ?? code
  );
}

const MAC_MODS = { mod: '⌘', alt: '⌥', shift: '⇧', join: '' } as const;
const PC_MODS = { mod: 'Ctrl', alt: 'Alt', shift: 'Shift', join: '+' } as const;

/** 운영체제에 맞는 단축키 글자: macOS "⌘⇧G", 그 밖 "Ctrl+Shift+G". `?`는 Shift를 따로 적지 않는다 */
export function chordText(chord: KeyChord, mac: boolean): string {
  const mods = mac ? MAC_MODS : PC_MODS;
  const shown =
    chord.code === QUESTION_CODE ? { ...chord, shift: false } : chord;
  return [
    shown.mod ? mods.mod : '',
    shown.alt ? mods.alt : '',
    shown.shift ? mods.shift : '',
    codeText(chord.code),
  ]
    .filter(Boolean)
    .join(mods.join);
}
