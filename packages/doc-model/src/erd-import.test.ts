import type { ErdCardinality } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import { selectCanvasNodes } from './canvas.ts';
import {
  addErdColumn,
  addErdRelation,
  addErdTable,
  updateErdColumn,
} from './erd-commands.ts';
import {
  type ErdImportColumn,
  type ErdImportSource,
  planErdImport,
} from './erd-import-plan.ts';
import { applyErdImport } from './erd-import.ts';
import { selectErd } from './erd-view.ts';
import {
  contentOf,
  idOf,
  newDoc,
  ORIGIN,
  undoOf,
} from './fixed-doc-test-fixture.ts';

const AT = { x: 0, y: 0 };

const column = (
  name: string,
  cells: Partial<ErdImportColumn> = {},
): ErdImportColumn => ({
  name,
  dataType: 'text',
  pk: false,
  nullable: false,
  unique: false,
  defaultValue: null,
  comment: '',
  ...cells,
});

const relation = (cardinality: ErdCardinality = 'one_to_many') => ({
  from: { table: 'user', column: 'id' },
  to: { table: 'saved_posting', column: 'user_id' },
  cardinality,
  onDelete: null,
});

function setup() {
  const doc = newDoc();
  const user = idOf(addErdTable(doc, { name: 'user' }, AT));
  const userId = idOf(addErdColumn(doc, { parent: user, name: 'id' }));
  const saved = idOf(addErdTable(doc, { name: 'saved_posting' }, AT));
  const savedUser = idOf(addErdColumn(doc, { parent: saved, name: 'user_id' }));
  const link = idOf(addErdRelation(doc, { from: userId, to: savedUser }));
  return { doc, user, userId, saved, savedUser, link };
}

/** setup과 같은 내용의 파일 */
const SAME: ErdImportSource = {
  tables: [
    { name: 'user', comment: '', columns: [column('id')] },
    { name: 'saved_posting', comment: '', columns: [column('user_id')] },
  ],
  relations: [relation()],
  partial: false,
};

function run(doc: Y.Doc, source: ErdImportSource, spots = new Map()) {
  const plan = planErdImport(selectErd(doc), source);
  applyErdImport(doc, plan, spots, ORIGIN);
  return plan.changes.map(({ kind, name, fields }) => [kind, name, ...fields]);
}

describe('ERD 가져오기', () => {
  it('같은 내용이면 바꿀 것이 없다', () => {
    const { doc } = setup();
    expect(run(doc, SAME)).toEqual([]);
  });

  it('이름으로 맞춰 id를 지키고 추가 · 변경 · 삭제를 한 번에 반영한다. ⌘Z 한 번에 돌아온다', () => {
    const { doc, user, userId, saved, savedUser, link } = setup();
    const before = selectErd(doc);
    const undo = undoOf(doc);
    const source: ErdImportSource = {
      ...SAME,
      tables: [
        {
          name: 'user',
          comment: '회원',
          columns: [column('id', { pk: true }), column('email')],
        },
        { name: 'posting', comment: '', columns: [column('id')] },
      ],
      relations: [],
    };
    const plan = planErdImport(before, source);
    const posting = plan.changes[3]!.id;
    applyErdImport(doc, plan, new Map([[posting, { x: 40, y: 80 }]]), ORIGIN);

    expect(plan.changes.map(({ kind, name }) => `${kind} ${name}`)).toEqual([
      'updated user',
      'updated user.id',
      'added user.email',
      'added posting',
      'added posting.id',
      'deleted saved_posting',
      'deleted user.id → saved_posting.user_id',
    ]);
    const { tables, relations } = selectErd(doc);
    expect(tables.map(({ id }) => id)).toEqual([user, posting]);
    expect(tables[0]).toMatchObject({ comment: '회원' });
    expect(tables[0]?.columns[0]).toMatchObject({ id: userId, pk: true });
    expect(relations).toEqual([]);
    expect(selectCanvasNodes(doc)).toContainEqual({
      id: posting,
      x: 40,
      y: 80,
    });
    contentOf(doc, 'erd');

    undo.undo();
    expect(selectErd(doc)).toEqual(before);
    expect(before.tables[1]).toMatchObject({ id: saved });
    expect(before.relations[0]).toMatchObject({ id: link, to: savedUser });
  });

  it('못 읽은 곳이 있으면 파일에 없는 것을 지우지 않는다', () => {
    const { doc } = setup();
    const changes = run(doc, {
      tables: [{ name: 'user', comment: '', columns: [column('email')] }],
      relations: [],
      partial: true,
    });
    expect(changes).toEqual([
      ['updated', 'user', 'order'],
      ['added', 'user.email'],
    ]);
    expect(selectErd(doc).relations).toHaveLength(1);
    expect(selectErd(doc).tables[0]?.columns.map(({ name }) => name)).toEqual([
      'email',
      'id',
    ]);
  });

  it('컬럼 순서를 파일대로 맞춘다. 맨 뒤에 더한 컬럼은 순서 변경이 아니다', () => {
    const { doc } = setup();
    const withColumns = (...names: string[]): ErdImportSource => ({
      ...SAME,
      tables: [
        { name: 'user', comment: '', columns: names.map((n) => column(n)) },
        ...SAME.tables.slice(1),
      ],
    });
    expect(run(doc, withColumns('id', 'name'))).toEqual([
      ['added', 'user.name'],
    ]);
    expect(run(doc, withColumns('name', 'email', 'id'))).toEqual([
      ['updated', 'user', 'order'],
      ['added', 'user.email'],
    ]);
    expect(selectErd(doc).tables[0]?.columns.map(({ name }) => name)).toEqual([
      'name',
      'email',
      'id',
    ]);
  });

  it('관계선은 두 끝으로 맞춘다. 방향은 1:N일 때만 맞춘다', () => {
    const { doc, link, userId, savedUser } = setup();
    const flipped = (cardinality: ErdCardinality) => ({
      ...SAME,
      relations: [
        {
          ...relation(cardinality),
          from: relation().to,
          to: relation().from,
        },
      ],
    });
    expect(run(doc, flipped('one_to_one'))).toEqual([
      ['updated', 'saved_posting.user_id → user.id', 'cardinality'],
    ]);
    expect(selectErd(doc).relations[0]).toMatchObject({ from: userId });
    run(doc, flipped('one_to_many'));
    expect(selectErd(doc).relations).toEqual([
      expect.objectContaining({ id: link, from: savedUser, to: userId }),
    ]);
  });

  it('고친 컬럼도 파일의 값으로 되돌린다', () => {
    const { doc, userId } = setup();
    updateErdColumn(doc, userId, { dataType: 'uuid', nullable: true });
    expect(run(doc, SAME)).toEqual([
      ['updated', 'user.id', 'dataType', 'nullable'],
    ]);
  });
});
