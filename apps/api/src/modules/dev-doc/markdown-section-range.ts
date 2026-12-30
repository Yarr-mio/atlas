import {
  markdownSections,
  markdownTextOf,
  type MarkdownSection,
  selectMarkdown,
} from '@polaris/doc-model';
import type * as Y from 'yjs';

const LINE_BREAK = /\r?\n/g;
const ENDS_WITH_LINE_BREAK = /\n$/;
const ENDS_WITH_BLANK_LINE = /\r?\n(\r?\n)$/;
const HIGH_SURROGATE = /[\uD800-\uDBFF]$/;
const SECTION_JOINER = '\n\n';
const NUL = '\0';
/** NUL이 이어진 토막과 그 사이의 글 */
const NUL_RUNS = /\0+|[^\0]+/g;

/** 원문의 [start, end)를 text로 바꾼다. 범위 밖 글자는 건드리지 않는다 */
export interface MarkdownChange {
  start: number;
  end: number;
  text: string;
}

/** 원문에서 절이 차지하는 자리. bodyEnd는 body의 끝, end는 다음 절의 시작이다 */
export interface MarkdownSectionRange extends MarkdownSection {
  start: number;
  bodyEnd: number;
  end: number;
}

/** 절마다 원문 위치를 붙인다. 절은 문서 끝까지 이어지므로 줄 수를 뒤에서부터 맞춘다(빈 머리말은 절이 아니다) */
export function markdownSectionRanges(
  markdown: string,
): MarkdownSectionRange[] {
  const breaks = [...markdown.matchAll(LINE_BREAK)];
  const lineStart = (line: number) => {
    const previous = breaks[line - 1];
    return previous ? previous.index + previous[0].length : 0;
  };
  const sections = markdownSections(markdown);
  const lineCounts = sections.map(({ body }) => body.split('\n').length);
  let line =
    breaks.length + 1 - lineCounts.reduce((sum, count) => sum + count, 0);
  return sections.map((section, index) => {
    const first = line;
    line += lineCounts[index]!;
    const lineBreak = breaks[line - 1];
    return {
      ...section,
      start: lineStart(first),
      bodyEnd: lineBreak?.index ?? markdown.length,
      end: lineBreak ? lineStart(line) : markdown.length,
    };
  });
}

export function applyChange(markdown: string, change: MarkdownChange): string {
  return (
    markdown.slice(0, change.start) + change.text + markdown.slice(change.end)
  );
}

/** 정확히 한 번 나오는 위치. 없거나 여러 번이면 null */
export function uniqueIndexOf(haystack: string, needle: string): number | null {
  const first = needle === '' ? -1 : haystack.indexOf(needle);
  return first === -1 || haystack.indexOf(needle, first + 1) !== -1
    ? null
    : first;
}

/** 절 내용을 통째로 바꾼다. 다음 절까지의 빈 줄은 그대로 둔다 */
export function replaceContent(
  markdown: string,
  range: MarkdownSectionRange,
  text: string,
): MarkdownChange {
  const { start, bodyEnd } = range;
  const content = markdown.slice(start, bodyEnd).trimEnd();
  return { start, end: start + content.length, text };
}

/** 끝 공백까지 포함한 절 본문(body)을 바꾼다 */
export function replaceBody(
  range: MarkdownSectionRange,
  text: string,
): MarkdownChange {
  return { start: range.start, end: range.bodyEnd, text };
}

/** 문서 끝에 절을 더한다. 앞 절과 빈 줄 하나로 나눈다 */
export function appendSection(markdown: string, body: string): MarkdownChange {
  const end = markdown.length;
  if (markdown.trim() === '') {
    return { start: 0, end, text: `${body}\n` };
  }
  let joiner = SECTION_JOINER;
  if (ENDS_WITH_BLANK_LINE.test(markdown)) {
    joiner = '';
  } else if (ENDS_WITH_LINE_BREAK.test(markdown)) {
    joiner = '\n';
  }
  return { start: end, end, text: `${joiner}${body}\n` };
}

export function insertSectionBefore(
  next: MarkdownSectionRange,
  body: string,
): MarkdownChange {
  const { start } = next;
  return { start, end: start, text: `${body}${SECTION_JOINER}` };
}

/** [start, end)를 지운다. 뒤에 남는 내용이 없으면 앞 절과 나누던 빈 줄도 지운다 */
export function removeRange(
  markdown: string,
  start: number,
  end: number,
): MarkdownChange {
  if (markdown.slice(end).trim() !== '') {
    return { start, end, text: '' };
  }
  const before = markdown.slice(0, start);
  const separator = ENDS_WITH_BLANK_LINE.exec(before)?.[1] ?? '';
  return {
    start: before.trim() === '' ? 0 : start - separator.length,
    end: markdown.length,
    text: '',
  };
}

const splitsPair = (text: string, at: number) =>
  at > 0 && at < text.length && HIGH_SURROGATE.test(text.slice(at - 1, at));

/** 앞뒤로 같은 글자를 뺀 실제로 바뀌는 구간. 이모지(서로게이트 쌍)의 가운데는 자르지 않는다 */
function narrowChange(
  current: string,
  { start, end, text }: MarkdownChange,
): MarkdownChange {
  const old = current.slice(start, end);
  const max = Math.min(old.length, text.length);
  let prefix = 0;
  while (prefix < max && old[prefix] === text[prefix]) {
    prefix += 1;
  }
  if (splitsPair(old, prefix) || splitsPair(text, prefix)) {
    prefix -= 1;
  }
  let suffix = 0;
  while (
    suffix < max - prefix &&
    old.at(-1 - suffix) === text.at(-1 - suffix)
  ) {
    suffix += 1;
  }
  if (
    splitsPair(old, old.length - suffix) ||
    splitsPair(text, text.length - suffix)
  ) {
    suffix -= 1;
  }
  return {
    start: start + prefix,
    end: end - suffix,
    text: text.slice(prefix, text.length - suffix),
  };
}

/** 고칠 본문. 저장된 본문과 읽기 응답에 없는 NUL은 빼서, 읽을 때 받은 위치 · 해시와 맞춘다(#457) */
export function editableMarkdown(doc: Y.Doc): string {
  return selectMarkdown(doc).replaceAll(NUL, '');
}

/** 열린 문서에서 NUL만 지운다. 지운 뒤의 본문은 editableMarkdown과 같다 */
function removeNul(doc: Y.Doc): void {
  const markdown = selectMarkdown(doc);
  const runs = markdown.slice(0, markdown.lastIndexOf(NUL) + 1).match(NUL_RUNS);
  if (!runs) {
    return;
  }
  // 하나씩 지우면 지울 때마다 자리를 처음부터 다시 찾는다. 한 번에 훑으며 지운다
  const delta = runs.map((run) =>
    run.startsWith(NUL) ? { delete: run.length } : { retain: run.length },
  );
  markdownTextOf(doc).applyDelta(delta);
}

/** 열린 문서에 쓴다. 범위 밖과 바뀌지 않은 글자를 지우지 않아 사람이 치던 자리가 밀리지 않는다(#439) */
export function writeMarkdownChange(doc: Y.Doc, change: MarkdownChange): void {
  const { start, end, text } = narrowChange(selectMarkdown(doc), change);
  const target = markdownTextOf(doc);
  if (end > start) {
    target.delete(start, end - start);
  }
  if (text !== '') {
    target.insert(start, text);
  }
}

/** editableMarkdown으로 구한 변경을 쓴다. 위치가 맞도록 남은 NUL을 먼저 지운다 */
export function writeEditedMarkdown(doc: Y.Doc, change: MarkdownChange): void {
  removeNul(doc);
  writeMarkdownChange(doc, change);
}
