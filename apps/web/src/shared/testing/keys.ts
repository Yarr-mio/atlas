/** userEvent.keyboard로 치는 되돌리기(Ctrl+Z) */
export const UNDO_KEYS = '{Control>}z{/Control}';

/** ProseMirror 본문의 되돌리기: Mac이면 ⌘Z, 아니면 Ctrl+Z */
const MOD = /Mac/.test(navigator.platform) ? 'Meta' : 'Control';
export const EDITOR_UNDO_KEYS = `{${MOD}>}z{/${MOD}}`;
