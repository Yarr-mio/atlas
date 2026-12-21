import * as Y from 'yjs';
import { decodeRelative, encodeRelative } from '@/shared/relative-position';

/** 고른 글의 시작 · 끝 Yjs 상대 위치(base64). 댓글 대상 `text`의 저장 형태 */
export interface TextRangeRef {
  position: string;
  end: string;
}

/** 지금 문서에서의 글 자리(Y.Text 순서 = 편집기 위치) */
export interface TextSpan {
  from: number;
  to: number;
}

/** 시작은 그 글자에, 끝은 마지막 글자에 붙인다(assoc -1): 앞뒤에 글을 더해도 범위가 늘지 않는다 */
const START_ASSOC = 0;
const END_ASSOC = -1;

export function encodeTextRange(
  text: Y.Text,
  { from, to }: TextSpan,
): TextRangeRef {
  return {
    position: encodeRelative(
      Y.createRelativePositionFromTypeIndex(text, from, START_ASSOC),
    ),
    end: encodeRelative(
      Y.createRelativePositionFromTypeIndex(text, to, END_ASSOC),
    ),
  };
}

function absoluteOf(doc: Y.Doc, position: string): Y.AbsolutePosition | null {
  const relative = decodeRelative(position);
  return relative
    ? Y.createAbsolutePositionFromRelativePosition(relative, doc)
    : null;
}

/** 범위의 지금 자리. ⌘Z로 되살린 글도 따라간다. 아직 받지 않았거나 깨진 값이면 null */
export function resolveTextRange(
  doc: Y.Doc,
  range: TextRangeRef,
): TextSpan | null {
  const from = absoluteOf(doc, range.position);
  const to = absoluteOf(doc, range.end);
  return from && to ? { from: from.index, to: to.index } : null;
}

/** 댓글 단 글을 모두 지웠는지(CM-7): 범위가 비었다. 모르면 false */
export function isTextRangeRemoved(doc: Y.Doc, range: TextRangeRef): boolean {
  const span = resolveTextRange(doc, range);
  return span !== null && span.to <= span.from;
}

/** 그 위치가 가리키던 글자가 지워졌다가 ⌘Z로 새 항목으로 되살아났는지(redone) */
function wasRestored(doc: Y.Doc, position: string): boolean {
  const id = decodeRelative(position)?.item;
  if (!id || Y.getState(doc.store, id.client) <= id.clock) {
    return false;
  }
  const item = Y.getItem(doc.store, id);
  return item instanceof Y.Item && item.deleted && item.redone !== null;
}

/**
 * ⌘Z로 되살린 글을 가리키도록 고친 범위. 그대로 · 지웠음 · 모름이면 null.
 * 되살린 연결(redone)은 저장되지 않아, 웹이 서버에 한 번 다시 저장해 새로 읽은 문서에서도 그 글에 붙게 한다
 */
export function movedTextRange(
  doc: Y.Doc,
  range: TextRangeRef,
): TextRangeRef | null {
  if (!wasRestored(doc, range.position) && !wasRestored(doc, range.end)) {
    return null;
  }
  const start = absoluteOf(doc, range.position);
  const span = resolveTextRange(doc, range);
  if (
    !start ||
    !span ||
    span.to <= span.from ||
    !(start.type instanceof Y.Text)
  ) {
    return null;
  }
  return encodeTextRange(start.type, span);
}
