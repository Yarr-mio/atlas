import { QaTcFormatId, type QaTcFormatId as FormatId } from './qa-tc-slash';

const BOLD = '**';
const BOLD_WRAP = '****';
const ITALIC = '*';
const STRIKE = '~~';
const STRIKE_WRAP = '~~~~';
const CODE = '`';
const FENCE = '```';
const BULLET = '- ';
const ORDERED = '1. ';
const INNER_GAP = '  ';

const FORMAT_SEED: Record<FormatId, string> = {
  [QaTcFormatId.bullet]: BULLET,
  [QaTcFormatId.ordered]: ORDERED,
  [QaTcFormatId.codeBlock]: `${FENCE}\n\n${FENCE}`,
  [QaTcFormatId.bold]: `${BOLD}${INNER_GAP}${BOLD}`,
  [QaTcFormatId.italic]: `${ITALIC}${INNER_GAP}${ITALIC}`,
  [QaTcFormatId.strike]: `${STRIKE}${INNER_GAP}${STRIKE}`,
  [QaTcFormatId.inlineCode]: `${CODE}${INNER_GAP}${CODE}`,
};

const FORMAT_CARET: Partial<Record<FormatId, number>> = {
  [QaTcFormatId.bold]: BOLD.length + 1,
  [QaTcFormatId.italic]: ITALIC.length + 1,
  [QaTcFormatId.strike]: STRIKE.length + 1,
  [QaTcFormatId.inlineCode]: CODE.length + 1,
  [QaTcFormatId.codeBlock]: FENCE.length + 1,
};

export const QaTcFormatBlockKind = {
  paragraph: 'paragraph',
  bullet: 'bullet',
  ordered: 'ordered',
  code: 'code',
} as const;

export type QaTcFormatBlock =
  | { kind: typeof QaTcFormatBlockKind.paragraph; text: string }
  | { kind: typeof QaTcFormatBlockKind.bullet; items: string[] }
  | { kind: typeof QaTcFormatBlockKind.ordered; items: string[] }
  | { kind: typeof QaTcFormatBlockKind.code; text: string };

/** `/` 서식 선택 뒤 칸에 넣을 표시 */
export function qaTcApplyFormat(id: FormatId): string {
  return FORMAT_SEED[id];
}

/** 서식 기호 사이에 커서를 둘 위치 */
export function qaTcFormatCaret(value: string): number | null {
  const entry = (Object.keys(FORMAT_SEED) as FormatId[]).find(
    (id) => FORMAT_SEED[id] === value,
  );
  if (!entry) {
    return null;
  }
  return FORMAT_CARET[entry] ?? null;
}

export function qaTcHasFormat(value: string): boolean {
  if (qaTcFormatCaret(value) !== null) {
    return false;
  }
  if (
    qaTcFormatBlocks(value).some(
      (block) => block.kind !== QaTcFormatBlockKind.paragraph,
    )
  ) {
    return true;
  }
  return value
    .split('\n')
    .some((line) => qaTcFormatSpans(line).some(spanHasMark));
}

function spanHasMark(span: QaTcFormatSpan): boolean {
  return Boolean(span.bold || span.italic || span.strike || span.code);
}

function takeList(
  lines: string[],
  start: number,
  mark: RegExp,
): { items: string[]; next: number } {
  const items: string[] = [];
  let index = start;
  while (index < lines.length && mark.test(lines[index] ?? '')) {
    items.push((lines[index] ?? '').replace(mark, ''));
    index += 1;
  }
  return { items, next: index };
}

function takeCode(
  lines: string[],
  start: number,
): { text: string; next: number } {
  const body: string[] = [];
  let index = start + 1;
  while (index < lines.length && lines[index] !== FENCE) {
    body.push(lines[index] ?? '');
    index += 1;
  }
  return { text: body.join('\n'), next: index + 1 };
}

/** 칸 글의 목록, 코드 블록, 문단 */
export function qaTcFormatBlocks(value: string): QaTcFormatBlock[] {
  const lines = value.split('\n');
  const blocks: QaTcFormatBlock[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index] ?? '';
    if (line === FENCE) {
      const code = takeCode(lines, index);
      blocks.push({ kind: QaTcFormatBlockKind.code, text: code.text });
      index = code.next;
      continue;
    }
    if (line.startsWith(BULLET)) {
      const list = takeList(lines, index, /^- /);
      blocks.push({ kind: QaTcFormatBlockKind.bullet, items: list.items });
      index = list.next;
      continue;
    }
    if (/^\d+\. /.test(line)) {
      const list = takeList(lines, index, /^\d+\. /);
      blocks.push({ kind: QaTcFormatBlockKind.ordered, items: list.items });
      index = list.next;
      continue;
    }
    blocks.push({ kind: QaTcFormatBlockKind.paragraph, text: line });
    index += 1;
  }
  return blocks;
}

export interface QaTcFormatSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
  code?: boolean;
}

const MARKS: {
  open: string;
  close: string;
  key: keyof QaTcFormatSpan;
}[] = [
  { open: BOLD_WRAP, close: BOLD_WRAP, key: 'bold' },
  { open: BOLD, close: BOLD, key: 'bold' },
  { open: STRIKE_WRAP, close: STRIKE_WRAP, key: 'strike' },
  { open: STRIKE, close: STRIKE, key: 'strike' },
  { open: CODE, close: CODE, key: 'code' },
  { open: ITALIC, close: ITALIC, key: 'italic' },
];

function italicOpen(text: string, start: number): boolean {
  return text[start] === ITALIC && text[start + 1] !== ITALIC;
}

function findOpen(text: string, from: number, open: string): number {
  let start = text.indexOf(open, from);
  while (start >= 0) {
    if (open !== ITALIC || italicOpen(text, start)) {
      return start;
    }
    start = text.indexOf(open, start + 1);
  }
  return -1;
}

function innerText(text: string, start: number, end: number, open: number) {
  return text.slice(start + open, end).trim();
}

function closedMark(
  text: string,
  from: number,
  mark: (typeof MARKS)[number],
): FormatHit | null {
  const start = findOpen(text, from, mark.open);
  if (start < 0) {
    return null;
  }
  const end = text.indexOf(mark.close, start + mark.open.length);
  if (end < 0 || innerText(text, start, end, mark.open.length) === '') {
    return null;
  }
  return {
    start,
    end,
    key: mark.key,
    open: mark.open.length,
    close: mark.close.length,
  };
}

interface FormatHit {
  start: number;
  end: number;
  key: keyof QaTcFormatSpan;
  open: number;
  close: number;
}

function nextMark(text: string, from: number): FormatHit | null {
  let found: FormatHit | null = null;
  for (const mark of MARKS) {
    const hit = closedMark(text, from, mark);
    if (hit && (!found || hit.start < found.start)) {
      found = hit;
    }
  }
  return found ?? openMark(text, from);
}

function openRest(rest: string, open: string, close: string): string {
  let body = rest.slice(open.length).trim();
  if (body.endsWith(close)) {
    body = body.slice(0, body.length - close.length).trim();
  }
  return body;
}

function openMark(text: string, from: number): FormatHit | null {
  const rest = text.slice(from);
  for (const mark of MARKS) {
    if (!rest.startsWith(mark.open)) {
      continue;
    }
    if (mark.open === ITALIC && rest.startsWith(BOLD)) {
      continue;
    }
    if (openRest(rest, mark.open, mark.close) === '') {
      continue;
    }
    return {
      start: from,
      end: text.length,
      key: mark.key,
      open: mark.open.length,
      close: 0,
    };
  }
  return null;
}

/** 한 줄 안의 굵게, 기울임, 취소선, 인라인 코드 */
export function qaTcFormatSpans(text: string): QaTcFormatSpan[] {
  const spans: QaTcFormatSpan[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const mark = nextMark(text, cursor);
    if (!mark) {
      spans.push({ text: text.slice(cursor) });
      break;
    }
    if (mark.start > cursor) {
      spans.push({ text: text.slice(cursor, mark.start) });
    }
    spans.push({
      text: text.slice(mark.start + mark.open, mark.end).trim(),
      [mark.key]: true,
    });
    cursor = mark.end + mark.close;
  }
  return spans.filter((span) => span.text !== '');
}
