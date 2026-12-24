import {
  addErdColumn,
  addErdRelation,
  addErdTable,
  addPolicyTable,
  checkDocument,
  deleteFixedItem,
  ensurePolicyCellBody,
  ensureSchemaVersion,
  fixedDocDependents,
  insertItem,
  selectErd,
  selectItem,
  selectPolicyTable,
  setPolicyCell,
  updateItem,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { idOf } from '@/shared/testing/created-id';
import { pair } from '@/shared/undo/testing/undo-pair';

const PLACE = { x: 0, y: 0 };

describe('되돌린 뒤 팀원이 고친 칸은 ⌘⇧Z로 덮지 않는다', () => {
  const titled = () => {
    const s = pair();
    insertItem(s.theirs, { id: 'a', fields: { title: '처음' } });
    s.sync();
    updateItem(s.mine, 'a', { title: '나', body: '나' }, s.origin);
    s.undo.undo();
    s.sync();
    return s;
  };

  it('칸 값: 팀원이 고친 칸만 남고 나머지 칸은 다시 쓴다', () => {
    const s = titled();
    updateItem(s.theirs, 'a', { title: '팀원' });
    s.sync();
    s.undo.redo();
    expect(selectItem(s.mine, 'a')?.fields).toEqual({
      title: '팀원',
      body: '나',
    });
  });

  it('팀원이 비운 칸은 다시 채우지 않는다', () => {
    const s = titled();
    s.theirs.getMap<Y.Map<unknown>>('items').get('a')?.delete('title');
    s.sync();
    s.undo.redo();
    expect(selectItem(s.mine, 'a')?.fields).toEqual({ body: '나' });
  });

  const cell = () => {
    const s = pair();
    ensureSchemaVersion(s.theirs);
    const { tableId, rowId } = addPolicyTable(s.theirs, {
      title: '회원',
      at: PLACE,
    });
    const columnId = selectPolicyTable(s.theirs, tableId)!.columns[0]!.id;
    const ref = { rowId: rowId!, columnId };
    setPolicyCell(s.theirs, ref, '처음\n둘째');
    s.sync();
    setPolicyCell(s.mine, ref, '내 글', s.origin);
    s.undo.undo();
    s.sync();
    return {
      ...s,
      body: () => ensurePolicyCellBody(s.theirs, ref)!,
      text: () => selectPolicyTable(s.mine, tableId)!.rows[0]!.cells[columnId],
    };
  };

  it.each([
    {
      name: '이어 쓴',
      edit: (body: Y.XmlFragment) => {
        const paragraph = new Y.XmlElement('paragraph');
        paragraph.insert(0, [new Y.XmlText('팀원')]);
        body.push([paragraph]);
      },
      kept: '처음\n둘째\n팀원',
    },
    {
      name: '일부를 지운',
      edit: (body: Y.XmlFragment) => body.delete(1, 1),
      kept: '처음',
    },
  ])('셀 본문: 팀원이 $name 본문을 내 글로 바꾸지 않는다', ({ edit, kept }) => {
    const s = cell();
    edit(s.body());
    s.sync();
    s.undo.redo();
    expect(s.text()).toBe(kept);
    s.undo.undo();
    s.undo.redo();
    expect(s.text()).toBe(kept);
  });

  it('다시 쓰면 팀원이 고친 관계선이 숨을 끝은 지금 값을 남긴다', () => {
    const s = pair(fixedDocDependents);
    ensureSchemaVersion(s.theirs);
    const table = idOf(addErdTable(s.theirs, { name: 'posting' }, PLACE));
    const [first, second, other] = ['id', 'key', 'other'].map((name) =>
      idOf(addErdColumn(s.theirs, { parent: table, name })),
    );
    const relation = idOf(
      addErdRelation(s.theirs, { from: first!, to: second! }),
    );
    s.sync();
    updateItem(s.mine, relation, { from: other! }, s.origin);
    s.undo.undo();
    s.sync();
    updateItem(s.theirs, relation, { cardinality: 'one_to_one' });
    deleteFixedItem(s.theirs, other!);
    s.sync();
    s.undo.redo();
    expect(selectErd(s.mine).relations).toMatchObject([
      { id: relation, from: first, to: second, cardinality: 'one_to_one' },
    ]);
    expect(checkDocument(s.mine, 'erd')).toMatchObject({ ok: true });
  });
});
