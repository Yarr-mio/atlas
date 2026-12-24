import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import { selectCanvasNodes, setCanvasRect } from './canvas.ts';
import {
  addErdColumn,
  addErdRelation,
  addErdTable,
  updateErdColumn,
  updateErdRelation,
  updateErdTable,
} from './erd-commands.ts';
import { selectErd } from './erd-view.ts';
import { deleteFixedItem, moveFixedItem } from './fixed-doc-commands.ts';
import { diffFixedDoc, fixedDocDuplicates } from './fixed-doc-projection.ts';
import {
  contentOf,
  idOf,
  merge,
  newDoc,
  ORIGIN,
  peerOf,
  projected,
  undoOf,
} from './fixed-doc-test-fixture.ts';

const AT = { x: 0, y: 0 };

function setup() {
  const doc = newDoc();
  const user = idOf(addErdTable(doc, { name: 'user' }, AT));
  const userId = idOf(addErdColumn(doc, { parent: user, name: 'id' }));
  const saved = idOf(addErdTable(doc, { name: 'saved_posting' }, AT));
  const savedUser = idOf(addErdColumn(doc, { parent: saved, name: 'user_id' }));
  const relation = idOf(addErdRelation(doc, { from: userId, to: savedUser }));
  return { doc, user, userId, saved, savedUser, relation };
}

const erd = (doc: Y.Doc) => contentOf(doc, 'erd');
const anchor = (doc: Y.Doc, id: string) =>
  projected(erd(doc), 'erd').find((a) => a.itemKey === id);

describe('ERD 명령', () => {
  it('테이블은 캔버스 자리와 함께 만들고 ⌘Z 한 번에 사라진다', () => {
    const doc = newDoc();
    const undo = undoOf(doc);
    const id = idOf(
      addErdTable(doc, { name: 'user' }, { x: 40, y: 80 }, ORIGIN),
    );
    expect(selectCanvasNodes(doc)).toEqual([{ id, x: 40, y: 80 }]);
    undo.undo();
    expect(selectErd(doc).tables).toEqual([]);
    undo.redo();
    expect(selectCanvasNodes(doc)).toEqual([{ id, x: 40, y: 80 }]);
  });

  it('같은 테이블 이름, 같은 테이블 안의 같은 컬럼 이름은 거부한다', () => {
    const { doc, user, userId, saved } = setup();
    expect(addErdTable(doc, { name: 'user' }, AT)).toMatchObject({
      existing: user,
    });
    expect(updateErdTable(doc, saved, { name: 'user' })).toMatchObject({
      existing: user,
    });
    expect(addErdColumn(doc, { parent: user, name: 'id' })).toMatchObject({
      existing: userId,
    });
    expect(addErdColumn(doc, { parent: saved, name: 'id' }).ok).toBe(true);
    expect(addErdTable(doc, { name: 'SavedPosting' }, AT)).toMatchObject({
      reason: 'invalid',
      fields: ['name'],
    });
  });

  it('지운 테이블의 이름은 다시 쓸 수 있다', () => {
    const { doc, user } = setup();
    deleteFixedItem(doc, user);
    expect(addErdTable(doc, { name: 'user' }, AT).ok).toBe(true);
  });

  it('테이블을 지우면 컬럼 · 관계선이 숨고, 되돌리면 함께 돌아온다', () => {
    const { doc, user } = setup();
    const undo = undoOf(doc);
    deleteFixedItem(doc, user, ORIGIN);
    expect(selectErd(doc).relations).toEqual([]);
    undo.undo();
    expect(selectErd(doc).relations).toHaveLength(1);
    expect(selectErd(doc).tables[0]?.columns).toHaveLength(1);
  });

  it('컬럼 순서를 바꾼다', () => {
    const { doc, user, userId } = setup();
    const name = idOf(addErdColumn(doc, { parent: user, name: 'name' }));
    moveFixedItem(doc, name, { after: null });
    expect(selectErd(doc).tables[0]?.columns.map(({ id }) => id)).toEqual([
      name,
      userId,
    ]);
  });
});

describe('ERD 동시 편집', () => {
  it('한 사람이 카드를 옮기고 다른 사람이 컬럼을 고쳐도 둘 다 남는다', () => {
    const { doc, user, userId } = setup();
    const peer = peerOf(doc);
    setCanvasRect(doc, user, { x: 300 });
    updateErdColumn(peer, userId, { pk: true });
    merge(doc, peer);
    expect(selectErd(doc)).toEqual(selectErd(peer));
    expect(selectErd(doc).tables[0]?.columns[0]?.pk).toBe(true);
    expect(selectCanvasNodes(peer)[0]?.x).toBe(300);
  });

  it('동시에 만든 같은 이름의 테이블은 둘 다 남고 겹침을 알 수 있다. 컬럼은 겹친 것이 아니다', () => {
    const doc = newDoc();
    const peer = peerOf(doc);
    const mine = idOf(addErdTable(doc, { name: 'user' }, AT));
    const theirs = idOf(addErdTable(peer, { name: 'user' }, AT));
    addErdColumn(doc, { parent: mine, name: 'id' });
    addErdColumn(peer, { parent: theirs, name: 'id' });
    merge(doc, peer);
    expect(fixedDocDuplicates(doc, 'erd')).toEqual(new Set([mine, theirs]));
    expect(erd(doc).items).toHaveProperty(theirs);
  });
});

describe('ERD 투영 · 이력', () => {
  it('테이블 이름을 바꾸면 컬럼 anchor 이름도 따라간다', () => {
    const { doc, saved, savedUser } = setup();
    updateErdTable(doc, saved, { name: 'bookmark' });
    expect(anchor(doc, saved)).toMatchObject({
      kind: 'erd_table',
      label: 'bookmark',
    });
    expect(anchor(doc, savedUser)).toMatchObject({
      kind: 'erd_column',
      label: 'bookmark.user_id',
    });
  });

  it('카드 위치 · 색 · 컬럼 순서 · 설명은 content_hash 입력이 아니고, 컬럼 · 관계가 바뀌면 바뀐다', () => {
    const { doc, saved, savedUser, relation } = setup();
    const note = idOf(addErdColumn(doc, { parent: saved, name: 'note' }));
    const before = anchor(doc, saved)?.content;
    setCanvasRect(doc, saved, { x: 500, y: 500 });
    updateErdTable(doc, saved, { color: 'blue', comment: '저장한 공고' });
    updateErdColumn(doc, savedUser, { comment: '저장한 사람' });
    moveFixedItem(doc, savedUser, { after: note });
    expect(anchor(doc, saved)?.content).toBe(before);

    const column = anchor(doc, savedUser)?.content;
    deleteFixedItem(doc, relation);
    expect(anchor(doc, savedUser)?.content).not.toBe(column);
    expect(anchor(doc, saved)?.content).not.toBe(before);
  });

  it('관계선은 외래키(to)가 있는 테이블의 계약이다. 가리켜지는 테이블은 그대로다', () => {
    const { doc, user, saved, savedUser, relation } = setup();
    const referenced = anchor(doc, user)?.content;
    const seen = [anchor(doc, saved)?.content];
    const changes = () => {
      const now = anchor(doc, saved)?.content;
      expect(seen).not.toContain(now);
      seen.push(now);
      expect(anchor(doc, user)?.content).toBe(referenced);
    };
    updateErdRelation(doc, relation, { onDelete: 'cascade' });
    changes();
    updateErdRelation(doc, relation, { cardinality: 'many_to_many' });
    changes();
    const before = erd(doc);
    deleteFixedItem(doc, relation);
    changes();
    expect(diffFixedDoc(before, erd(doc), 'erd')).toMatchObject([
      { itemKey: savedUser, fields: ['relations'] },
    ]);
  });

  it('테이블을 지우면 컬럼 anchor도 deleted고, 이력은 테이블 한 줄이다(AC-CM-09)', () => {
    const { doc, user, userId, savedUser } = setup();
    const before = erd(doc);
    deleteFixedItem(doc, user);
    expect(anchor(doc, user)?.deleted).toBe(true);
    expect(anchor(doc, userId)?.deleted).toBe(true);
    expect(
      diffFixedDoc(before, erd(doc), 'erd').map((c) => [
        c.itemKey,
        c.kind,
        c.fields,
      ]),
    ).toEqual([
      [user, 'deleted', []],
      [savedUser, 'updated', ['relations']],
    ]);
  });

  it('카드만 옮긴 저장은 이력이 없다', () => {
    const { doc, user } = setup();
    const before = erd(doc);
    setCanvasRect(doc, user, { x: 9 });
    expect(diffFixedDoc(before, erd(doc), 'erd')).toEqual([]);
  });
});
