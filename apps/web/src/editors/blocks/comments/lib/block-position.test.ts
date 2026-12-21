import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { isBlockRemoved } from '@/editors/blocks/comments/lib/block-position';

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function paragraphs(count: number): {
  doc: Y.Doc;
  body: Y.XmlFragment;
  undo: Y.UndoManager;
} {
  const doc = new Y.Doc();
  const body = doc.getXmlFragment('body');
  body.insert(
    0,
    Array.from({ length: count }, () => new Y.XmlElement('paragraph')),
  );
  return { doc, body, undo: new Y.UndoManager(body) };
}

/** 블록 위치는 그 블록 항목을 가리킨다(y-prosemirror absolutePositionToRelativePosition과 같은 꼴) */
function positionOf(type: Y.XmlFragment | Y.XmlElement, index: number): string {
  return toBase64(
    Y.encodeRelativePosition(
      Y.createRelativePositionFromTypeIndex(type, index),
    ),
  );
}

describe('댓글을 단 블록이 지워졌는지 (CM-7)', () => {
  it('지우면 숨김, ⌘Z로 되살리면 보임', () => {
    const { doc, body, undo } = paragraphs(3);
    const position = positionOf(body, 1);
    expect(isBlockRemoved(doc, position)).toBe(false);

    body.delete(1, 1);
    expect(isBlockRemoved(doc, position)).toBe(true);

    undo.undo();
    expect(isBlockRemoved(doc, position)).toBe(false);
  });

  it('다음 블록으로 옮겨 붙지 않는다: Yjs는 다음 블록 자리를 주지만 지움으로 판정한다', () => {
    const { doc, body } = paragraphs(3);
    const position = positionOf(body, 1);
    body.delete(1, 1);
    const absolute = Y.createAbsolutePositionFromRelativePosition(
      Y.decodeRelativePosition(
        Uint8Array.from(atob(position), (char) => char.charCodeAt(0)),
      ),
      doc,
    );
    expect(absolute?.index).toBe(1);
    expect(isBlockRemoved(doc, position)).toBe(true);
  });

  it('감싼 목록이 지워지면 그 안 항목도 지움', () => {
    const doc = new Y.Doc();
    const body = doc.getXmlFragment('body');
    const list = new Y.XmlElement('bullet_list');
    body.insert(0, [list]);
    list.insert(0, [
      new Y.XmlElement('list_item'),
      new Y.XmlElement('list_item'),
    ]);
    const position = positionOf(list, 1);
    const undo = new Y.UndoManager(body);

    body.delete(0, 1);
    expect(isBlockRemoved(doc, position)).toBe(true);
    undo.undo();
    expect(isBlockRemoved(doc, position)).toBe(false);
  });

  it('맨 앞 블록 · 깨진 값 · 다른 문서의 위치', () => {
    const { doc, body } = paragraphs(2);
    const first = positionOf(body, 0);
    expect(isBlockRemoved(doc, first)).toBe(false);
    body.delete(0, 1);
    expect(isBlockRemoved(doc, first)).toBe(true);
    expect(isBlockRemoved(doc, '!!')).toBe(false);
    expect(isBlockRemoved(new Y.Doc(), first)).toBe(false);
  });
});
