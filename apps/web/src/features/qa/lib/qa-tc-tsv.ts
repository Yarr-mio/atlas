const QUOTE = '"';
const TAB = '\t';
const NEWLINE = '\n';
const RETURN = '\r';

interface ParseState {
  rows: string[][];
  row: string[];
  field: string;
  quoted: boolean;
}

function finishField(state: ParseState) {
  state.row.push(state.field);
  state.field = '';
}

function quotedChar(state: ParseState, text: string, index: number): number {
  const char = text[index] ?? '';
  if (char !== QUOTE) {
    state.field += char;
    return index;
  }
  if (text[index + 1] === QUOTE) {
    state.field += QUOTE;
    return index + 1;
  }
  state.quoted = false;
  return index;
}

function plainChar(state: ParseState, char: string) {
  if (char === QUOTE && state.field === '') {
    state.quoted = true;
  } else if (char === TAB) {
    finishField(state);
  } else if (char === NEWLINE) {
    finishField(state);
    state.rows.push(state.row);
    state.row = [];
  } else if (char !== RETURN) {
    state.field += char;
  }
}

/** 엑셀 TSV 해석, 따옴표 안의 줄바꿈과 탭 유지 */
export function parseTsv(text: string): string[][] {
  const state: ParseState = { rows: [], row: [], field: '', quoted: false };
  for (let index = 0; index < text.length; index += 1) {
    if (state.quoted) {
      index = quotedChar(state, text, index);
    } else {
      plainChar(state, text[index] ?? '');
    }
  }
  finishField(state);
  state.rows.push(state.row);
  const last = state.rows.at(-1);
  if (
    state.rows.length > 1 &&
    last?.length === 1 &&
    last[0] === '' &&
    /[\r\n]$/.test(text)
  ) {
    state.rows.pop();
  }
  return state.rows;
}

function escapeField(value: string): string {
  if (/[\t\n\r"]/.test(value)) {
    return `"${value.replaceAll(QUOTE, '""')}"`;
  }
  return value;
}

export function toTsv(rows: readonly (readonly string[])[]): string {
  return rows.map((row) => row.map(escapeField).join(TAB)).join(NEWLINE);
}
