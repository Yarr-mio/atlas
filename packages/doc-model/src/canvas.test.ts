import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { selectCanvasNodes, setCanvasRect } from './canvas.ts';
import { deleteItem, insertItem, updateItem } from './commands.ts';
import { diffItems } from './diff.ts';
import { checkDocument } from './json.ts';
import { projectDocument } from './projection.ts';
import { selectItem } from './selectors.ts';
import { ensureSchemaVersion } from './structure.ts';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const ROW = '00000000-0000-4000-8000-00000000000c';

function sync(from: Y.Doc, to: Y.Doc): void {
  Y.applyUpdate(to, Y.encodeStateAsUpdate(from, Y.encodeStateVector(to)));
}

function content(doc: Y.Doc) {
  const check = checkDocument(doc);
  if (!check.ok) {
    throw new Error(check.paths.join(','));
  }
  return check.content;
}

function placed(doc: Y.Doc, id: string, x: number, y: number): void {
  doc.transact(() => {
    insertItem(doc, { id, fields: { title: id } });
    setCanvasRect(doc, id, { x, y });
  });
}

describe('캔버스 선택 함수 · 명령', () => {
  it('위치가 있는 항목만 노드로, 항목 순서대로 읽는다', () => {
    const doc = new Y.Doc();
    placed(doc, B, 10, 20);
    insertItem(doc, { id: ROW, fields: { title: '행' } });
    placed(doc, A, 0, 0);
    setCanvasRect(doc, A, { width: 320, height: 160 });
    expect(selectCanvasNodes(doc)).toEqual([
      { id: B, x: 10, y: 20 },
      { id: A, x: 0, y: 0, width: 320, height: 160 },
    ]);
  });

  it('위치 · 크기는 내용 칸이 아니라 편집기 fields로 못 쓰고 fields에도 안 보인다', () => {
    const doc = new Y.Doc();
    placed(doc, A, 1, 2);
    expect(selectItem(doc, A)?.fields).toEqual({ title: A });
    expect(() => updateItem(doc, A, { x: 3 })).toThrow();
    expect(() => insertItem(doc, { id: B, fields: { width: 1 } })).toThrow();
  });

  it('넘긴 값만 바꿔서 동시에 고친 위치와 크기가 합쳐진다', () => {
    const left = new Y.Doc();
    placed(left, A, 0, 0);
    const right = new Y.Doc();
    sync(left, right);
    setCanvasRect(left, A, { x: 100, y: 50 });
    setCanvasRect(right, A, { width: 400 });
    sync(left, right);
    sync(right, left);
    expect(selectCanvasNodes(right)).toEqual([
      { id: A, x: 100, y: 50, width: 400 },
    ]);
  });

  it('삭제된 노드는 빠지고 명령은 false, 숫자가 아니면 막는다', () => {
    const doc = new Y.Doc();
    placed(doc, A, 0, 0);
    expect(() => setCanvasRect(doc, A, { x: Number.NaN })).toThrow();
    deleteItem(doc, A);
    expect(selectCanvasNodes(doc)).toEqual([]);
    expect(setCanvasRect(doc, A, { x: 1 })).toBe(false);
    expect(setCanvasRect(doc, B, { x: 1 })).toBe(false);
  });

  it('옮기기는 내용 변경이 아니다: content_hash · 버전 비교가 그대로다', () => {
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    placed(doc, A, 0, 0);
    const before = content(doc);
    setCanvasRect(doc, A, { x: 500, y: 500 });
    const after = content(doc);
    const hashOf = (value: typeof before) =>
      projectDocument(value, 'policy').anchors[0]?.content;
    expect(hashOf(after)).toBe(hashOf(before));
    expect(diffItems(before, after)).toEqual([]);
  });

  it('origin을 트랜잭션에 넘긴다(L1 trackedOrigins)', () => {
    const doc = new Y.Doc();
    placed(doc, A, 0, 0);
    const origins: unknown[] = [];
    doc.on('afterTransaction', (tr) => origins.push(tr.origin));
    setCanvasRect(doc, A, { x: 1 }, 'me');
    expect(origins).toEqual(['me']);
  });
});
