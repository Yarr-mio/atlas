import type * as Y from 'yjs';
import { markdownTextOf } from './markdown.ts';
import { codeFenceTracker } from './markdown-fence.ts';

/** Obsidian 호환 위키링크(D-5): `[[파일명]]` · `[[파일명|표시]]` · `[[파일명#제목]]`(· `[[파일명#제목|표시]]`) */
export interface Wikilink {
  /** `[[`부터 `]]`까지 원문 위치 */
  readonly from: number;
  readonly to: number;
  /** 대상 파일명(고정 문서는 이름) */
  readonly target: string;
  /** 대상 파일명 원문 위치 */
  readonly targetFrom: number;
  readonly heading: string | null;
  /** 제목 원문 위치. 제목이 없으면 null */
  readonly headingFrom: number | null;
  readonly alias: string | null;
}

export interface TextEdit {
  readonly from: number;
  readonly to: number;
  readonly insert: string;
}

const WIKILINK = /\[\[([^\]\n]+?)\]\]/g;
const INLINE_CODE = /(`+)[^`\n]*?\1/g;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;
const NOT_LINE_BREAK = /[^\n]/g;
const ALIAS_MARK = '|';
const HEADING_MARK = '#';
const LINK_OPEN = 2;
const NO_INDEX = -1;

function emptyOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

const blank = (text: string): string => text.replace(NOT_LINE_BREAK, ' ');

/** 코드 블록 · 인라인 코드 · HTML 주석(템플릿 가이드)을 같은 길이의 공백으로 가린다(위치는 그대로) */
function maskCode(markdown: string): string {
  const inCode = codeFenceTracker();
  return markdown
    .replace(HTML_COMMENT, blank)
    .split('\n')
    .map((line) =>
      inCode(line)
        ? ' '.repeat(line.length)
        : line.replace(INLINE_CODE, (code) => ' '.repeat(code.length)),
    )
    .join('\n');
}

function wikilinkAt(match: RegExpExecArray): Wikilink | null {
  const inner = match[1]!;
  const aliasAt = inner.indexOf(ALIAS_MARK);
  const reference = aliasAt === NO_INDEX ? inner : inner.slice(0, aliasAt);
  const headingAt = reference.indexOf(HEADING_MARK);
  const rawTarget =
    headingAt === NO_INDEX ? reference : reference.slice(0, headingAt);
  const target = rawTarget.trim();
  if (target === '') {
    return null;
  }
  const rawHeading =
    headingAt === NO_INDEX ? '' : reference.slice(headingAt + 1);
  const heading = emptyOrNull(rawHeading);
  return {
    from: match.index,
    to: match.index + match[0].length,
    target,
    targetFrom:
      match.index + LINK_OPEN + rawTarget.length - rawTarget.trimStart().length,
    heading,
    headingFrom:
      heading === null
        ? null
        : match.index +
          LINK_OPEN +
          headingAt +
          1 +
          rawHeading.length -
          rawHeading.trimStart().length,
    alias: aliasAt === NO_INDEX ? null : emptyOrNull(inner.slice(aliasAt + 1)),
  };
}

/** 코드 밖의 위키링크들(원문 순서) */
export function parseWikilinks(markdown: string): Wikilink[] {
  const links: Wikilink[] = [];
  for (const match of maskCode(markdown).matchAll(WIKILINK)) {
    const link = wikilinkAt(match);
    if (link !== null) {
      links.push(link);
    }
  }
  return links;
}

/** 대상 이름이 from인 링크의 파일명 부분만 to로 바꾸는 편집(앞에서 뒤 순서) */
export function wikilinkRenameEdits(
  markdown: string,
  from: string,
  to: string,
): TextEdit[] {
  return parseWikilinks(markdown)
    .filter((link) => link.target === from)
    .map((link) => ({
      from: link.targetFrom,
      to: link.targetFrom + link.target.length,
      insert: to,
    }));
}

/** 문서(target) 안 항목 이름(옛 이름 → 새 이름)이 든 링크의 `#항목` 부분만 바꾸는 편집 */
export function wikilinkItemRenameEdits(
  markdown: string,
  target: string,
  names: ReadonlyMap<string, string>,
): TextEdit[] {
  return parseWikilinks(markdown).flatMap(
    ({ target: linked, heading, headingFrom }) => {
      const insert = heading === null ? undefined : names.get(heading);
      return linked === target &&
        insert !== undefined &&
        heading !== null &&
        headingFrom !== null
        ? [{ from: headingFrom, to: headingFrom + heading.length, insert }]
        : [];
    },
  );
}

function applyEdits(
  text: Y.Text,
  edits: readonly TextEdit[],
  origin?: unknown,
): number {
  text.doc?.transact(() => {
    for (const edit of [...edits].reverse()) {
      text.delete(edit.from, edit.to - edit.from);
      text.insert(edit.from, edit.insert);
    }
  }, origin);
  return edits.length;
}

/** 문서 이름이 바뀌면 본문(Y.Text)의 링크를 고친다(D-5). 바꾼 링크 수 */
export function renameWikilinks(
  doc: Y.Doc,
  from: string,
  to: string,
  origin?: unknown,
): number {
  const text = markdownTextOf(doc);
  return applyEdits(text, wikilinkRenameEdits(text.toJSON(), from, to), origin);
}

/**
 * 고정 문서의 항목 이름이 바뀌면 본문의 `[[문서#옛 이름]]`을 고친다(CM-4 · AC-CM-04).
 * 한 번에 바꾸므로 두 항목이 이름을 맞바꿔도 된다. 바꾼 링크 수
 */
export function renameWikilinkItems(
  doc: Y.Doc,
  target: string,
  names: ReadonlyMap<string, string>,
  origin?: unknown,
): number {
  const text = markdownTextOf(doc);
  const edits = wikilinkItemRenameEdits(text.toJSON(), target, names);
  return applyEdits(text, edits, origin);
}
