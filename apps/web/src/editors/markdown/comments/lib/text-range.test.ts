import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  encodeTextRange,
  isTextRangeRemoved,
  movedTextRange,
  resolveTextRange,
} from '@/editors/markdown/comments/lib/text-range';

const BODY = '## 현재 상태\nE-3 근거를 표에 추가\n## 결정';
const TARGET = 'E-3 근거';

function setup() {
  const doc = new Y.Doc();
  const text = doc.getText('markdown');
  text.insert(0, BODY);
  const from = BODY.indexOf(TARGET);
  const range = encodeTextRange(text, { from, to: from + TARGET.length });
  return { doc, text, from, range, undo: new Y.UndoManager(text) };
}

describe('글 범위 댓글 위치 (W11-07 I01 · CM-7)', () => {
  it('앞에 글을 더해도 그 글을 따라가고, 범위 앞뒤에 친 글은 범위에 들지 않는다', () => {
    const { doc, text, from, range } = setup();
    text.insert(0, '머리말\n');
    const span = resolveTextRange(doc, range);
    const shifted = from + '머리말\n'.length;
    expect(span).toEqual({ from: shifted, to: shifted + TARGET.length });
    text.insert(shifted + TARGET.length, '!!');
    text.insert(shifted, '>');
    expect(resolveTextRange(doc, range)).toEqual({
      from: shifted + 1,
      to: shifted + 1 + TARGET.length,
    });
  });

  it('댓글 단 글을 모두 지우면 숨김, ⌘Z로 되살리면 보이고 일부만 지우면 남은 글', () => {
    const { doc, text, from, range, undo } = setup();
    text.delete(from, TARGET.length);
    expect(isTextRangeRemoved(doc, range)).toBe(true);
    undo.undo();
    expect(isTextRangeRemoved(doc, range)).toBe(false);
    expect(resolveTextRange(doc, range)).toEqual({
      from,
      to: from + TARGET.length,
    });
    text.delete(from, 2);
    expect(resolveTextRange(doc, range)).toEqual({
      from,
      to: from + TARGET.length - 2,
    });
  });

  it('⌘Z로 되살린 글은 고칠 위치를 주고, 그 위치는 새로 읽은 문서(GC)에서도 그 글', () => {
    const { doc, text, from, range, undo } = setup();
    expect(movedTextRange(doc, range)).toBeNull();
    text.delete(from, TARGET.length);
    expect(movedTextRange(doc, range)).toBeNull();
    undo.undo();
    const moved = movedTextRange(doc, range);
    expect(moved).not.toBeNull();

    const reloaded = new Y.Doc();
    Y.applyUpdate(reloaded, Y.encodeStateAsUpdate(doc));
    expect(isTextRangeRemoved(reloaded, range)).toBe(true);
    const span = moved && resolveTextRange(reloaded, moved);
    expect(
      span && reloaded.getText('markdown').toJSON().slice(span.from, span.to),
    ).toBe(TARGET);
  });
});
