/** userEvent.keyboard로 치는 되돌리기(Ctrl+Z) */
export const UNDO_KEYS = '{Control>}z{/Control}';

/** userEvent.keyboard로 치는 다시 실행(Ctrl+Shift+Z) */
export const REDO_KEYS = '{Control>}{Shift>}z{/Shift}{/Control}';

/** ProseMirror 본문의 되돌리기: Mac이면 ⌘Z, 아니면 Ctrl+Z */
const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
export const EDITOR_UNDO_KEYS = `{${MOD}>}z{/${MOD}}`;

/**
 * 복사 · 잘라내기 · 붙여넣기: 브라우저가 클립보드 이벤트를 내는 키(Mac ⌘, 아니면 Ctrl).
 * Mac에서 Ctrl+C를 치면 이벤트가 오지 않아 CI(Linux)와 다른 길을 검사하게 된다
 */
export const COPY_KEYS = `{${MOD}>}c{/${MOD}}`;
export const CUT_KEYS = `{${MOD}>}x{/${MOD}}`;
export const PASTE_KEYS = `{${MOD}>}v{/${MOD}}`;
