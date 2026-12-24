import {
  addErdTable,
  ensureSchemaVersion,
  setCanvasRect,
  updateErdColumn,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { createErdModelSelector } from '@/editors/erd/lib/erd-model';
import {
  connectionEnds,
  relationEdge,
  relationEnds,
} from '@/editors/erd/relations/lib/relation-ends';
import { newErdDoc, seedErd } from '@/editors/erd/testing/erd-seed';

function seeded() {
  const doc = newErdDoc();
  const seed = seedErd(doc);
  const select = createErdModelSelector();
  return { doc, select, model: select(doc), ...seed };
}

describe('ERD 화면 모델', () => {
  it('외래키는 N 쪽 컬럼에만, 이은 표시는 두 끝에 붙는다', () => {
    const { model, tables, columns } = seeded();
    const column = (table: string, id: string) =>
      model.cards.get(table)?.columns.find((each) => each.id === id);
    expect(column(tables.saved, columns.savedUser)).toMatchObject({
      fk: true,
      linked: true,
    });
    expect(column(tables.user, columns.userId)).toMatchObject({
      fk: false,
      linked: true,
    });
    expect(column(tables.user, columns.email)?.linked).toBe(false);
  });

  it('고친 테이블의 카드만 새 객체가 된다', () => {
    const { doc, select, model, tables, columns } = seeded();
    updateErdColumn(doc, columns.email, { name: 'mail' });
    const next = select(doc);
    expect(next.cards.get(tables.user)).not.toBe(model.cards.get(tables.user));
    expect(next.cards.get(tables.saved)).toBe(model.cards.get(tables.saved));
  });

  it('카드를 끌어 옮기는 동안 카드 내용은 그대로다', () => {
    const { doc, select, model, tables } = seeded();
    setCanvasRect(doc, tables.user, { x: 9, y: 9 });
    expect(select(doc).cards.get(tables.user)).toBe(
      model.cards.get(tables.user),
    );
  });

  it('두 사람이 동시에 만든 같은 이름의 테이블은 겹침으로 표시한다', () => {
    const mine = new Y.Doc();
    const theirs = new Y.Doc();
    ensureSchemaVersion(mine);
    Y.applyUpdate(theirs, Y.encodeStateAsUpdate(mine));
    addErdTable(mine, { name: 'user' }, { x: 0, y: 0 });
    addErdTable(theirs, { name: 'user' }, { x: 0, y: 0 });
    Y.applyUpdate(mine, Y.encodeStateAsUpdate(theirs));
    const cards = [...createErdModelSelector()(mine).cards.values()];
    expect(cards).toHaveLength(2);
    expect(cards.some(({ duplicate }) => duplicate)).toBe(true);
  });
});

describe('관계의 두 끝', () => {
  it('먼저 고른 쪽이 1이고, 나중 쪽만 PK면 뒤집는다', () => {
    const { model, columns } = seeded();
    const { email, name, postingId } = columns;
    expect(relationEnds(model, email, name)).toEqual({ from: email, to: name });
    expect(relationEnds(model, name, postingId)).toEqual({
      from: postingId,
      to: name,
    });
  });

  it('같은 컬럼 · 이미 이은 쌍 · 없는 컬럼은 잇지 않는다', () => {
    const { model, columns } = seeded();
    expect(relationEnds(model, columns.email, columns.email)).toBeNull();
    expect(relationEnds(model, columns.savedUser, columns.userId)).toBeNull();
    expect(relationEnds(model, columns.email, 'ghost')).toBeNull();
    expect(
      connectionEnds(model, {
        source: 'a',
        target: 'b',
        sourceHandle: null,
        targetHandle: null,
      }),
    ).toBeNull();
  });

  it('1 쪽 테이블이 오른쪽에 있으면 `N:1`로 읽힌다', () => {
    const { model, tables } = seeded();
    const [byUser] = model.relations;
    const label = (user: number, saved: number) =>
      relationEdge(
        byUser!,
        model,
        new Map([
          [tables.user, user],
          [tables.saved, saved],
        ]),
      ).label;
    expect(label(0, 100)).toBe('1:N');
    expect(label(100, 0)).toBe('N:1');
  });
});
