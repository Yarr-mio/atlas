import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  decodeBlockPosition,
  followBlockPosition,
  isBlockRemoved,
  movedBlockPosition,
} from '@/editors/blocks/comments/lib/block-position';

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

  it('맨 앞 블록 앞에 새 블록을 넣으면 그 위치는 그대로 그 블록', () => {
    const { doc, body } = paragraphs(1);
    const position = positionOf(body, 0);
    body.insert(0, [new Y.XmlElement('paragraph')]);
    expect(isBlockRemoved(doc, position)).toBe(false);
    expect(indexOf(doc, position)).toBe(1);
  });
});

/** y-prosemirror가 블록 종류를 바꾸는 방식: 한 트랜잭션에서 지우고 같은 자리에 새 요소 */
function replace(body: Y.XmlFragment, index: number, nodeName: string) {
  body.doc?.transact(() => {
    body.delete(index, 1);
    body.insert(index, [new Y.XmlElement(nodeName)]);
  });
}

/** 블록 위치를 따라간 뒤의 자리(부모 안 순서). 지웠으면 null */
function indexOf(doc: Y.Doc, position: string): number | null {
  const relative = decodeBlockPosition(position);
  const followed = relative && followBlockPosition(doc, relative);
  return followed
    ? (Y.createAbsolutePositionFromRelativePosition(followed, doc)?.index ??
        null)
    : null;
}

describe('블록 종류만 바꾸면 대화가 그 블록에 남는다 (W10 결정 3, 리뷰 #262)', () => {
  it('문단 → 제목 · 목록이면 새 블록을 따라가고, ⌘Z로 되돌리면 옛 블록', () => {
    const { doc, body, undo } = paragraphs(3);
    const position = positionOf(body, 1);

    replace(body, 1, 'heading');
    expect(isBlockRemoved(doc, position)).toBe(false);
    expect(indexOf(doc, position)).toBe(1);

    undo.stopCapturing();
    replace(body, 1, 'bullet_list');
    expect(indexOf(doc, position)).toBe(1);

    undo.undo();
    undo.undo();
    expect(isBlockRemoved(doc, position)).toBe(false);
    expect(indexOf(doc, position)).toBe(1);
  });

  it('제목으로 바꾼 뒤 다시 문단으로 되돌려도(Backspace · `텍스트`) 따라간다', () => {
    const { doc, body } = paragraphs(3);
    const position = positionOf(body, 1);
    replace(body, 1, 'heading');
    replace(body, 1, 'paragraph');
    expect(isBlockRemoved(doc, position)).toBe(false);
    expect(indexOf(doc, position)).toBe(1);
  });

  it('앞에 먼저 지운 블록이 있어도 따라간다', () => {
    const { doc, body } = paragraphs(4);
    const position = positionOf(body, 2);
    body.delete(1, 1);
    replace(body, 1, 'heading');
    expect(indexOf(doc, position)).toBe(1);
  });

  it('지운 뒤 같은 자리에 새 문단을 넣어도(Enter) 숨긴 채로 둔다', () => {
    const { doc, body } = paragraphs(3);
    const position = positionOf(body, 1);
    body.delete(1, 1);
    body.insert(1, [new Y.XmlElement('paragraph')]);
    expect(isBlockRemoved(doc, position)).toBe(true);
  });

  it('바꾼 세션이 저장한 새 위치는 새로 읽은 문서(GC로 옛 블록을 따라갈 수 없음)에서도 그 블록에 붙는다', () => {
    const { doc, body } = paragraphs(3);
    const position = positionOf(body, 1);
    replace(body, 1, 'heading');
    replace(body, 1, 'paragraph');
    const moved = movedBlockPosition(doc, position);
    expect(moved).not.toBeNull();
    expect(movedBlockPosition(doc, moved ?? '')).toBeNull();

    const reloaded = new Y.Doc();
    Y.applyUpdate(reloaded, Y.encodeStateAsUpdate(doc));
    expect(isBlockRemoved(reloaded, position)).toBe(true);
    expect(isBlockRemoved(reloaded, moved ?? '')).toBe(false);
    expect(indexOf(reloaded, moved ?? '')).toBe(1);
  });

  it('새 위치를 저장한 뒤 ⌘Z로 종류를 되돌려도 그 블록에 붙고, 지우면 숨는다', () => {
    const { doc, body, undo } = paragraphs(3);
    const position = positionOf(body, 1);
    undo.stopCapturing();
    replace(body, 1, 'heading');
    const moved = movedBlockPosition(doc, position) ?? '';
    undo.undo();
    expect(isBlockRemoved(doc, moved)).toBe(false);
    expect(indexOf(doc, moved)).toBe(1);
    const restored = movedBlockPosition(doc, moved) ?? '';
    undo.redo();
    expect(indexOf(doc, moved)).toBe(1);
    expect(indexOf(doc, restored)).toBe(1);
    body.delete(1, 1);
    expect(isBlockRemoved(doc, moved)).toBe(true);
    expect(isBlockRemoved(doc, restored)).toBe(true);
  });

  it('그대로인 블록 · 지운 블록은 고칠 위치가 없다', () => {
    const { doc, body } = paragraphs(2);
    const position = positionOf(body, 1);
    expect(movedBlockPosition(doc, position)).toBeNull();
    body.delete(1, 1);
    expect(movedBlockPosition(doc, position)).toBeNull();
  });
});
