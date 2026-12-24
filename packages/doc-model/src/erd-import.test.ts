import type { ErdCardinality } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import { selectCanvasNodes } from './canvas.ts';
import {
  addErdColumn,
  addErdRelation,
  addErdTable,
  updateErdColumn,
  updateErdTable,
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
  merge,
  newDoc,
  ORIGIN,
  peerOf,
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

  it('관계선은 두 끝으로 맞춘다. 방향은 N:M이 아니면 파일을 따른다', () => {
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
    expect(run(doc, flipped('many_to_many'))).toEqual([
      ['updated', 'saved_posting.user_id → user.id', 'cardinality'],
    ]);
    expect(selectErd(doc).relations[0]).toMatchObject({ from: userId });
    expect(run(doc, flipped('one_to_one'))).toEqual([
      [
        'updated',
        'saved_posting.user_id → user.id',
        'from',
        'to',
        'cardinality',
      ],
    ]);
    expect(selectErd(doc).relations).toEqual([
      expect.objectContaining({ id: link, from: savedUser, to: userId }),
    ]);
    run(doc, SAME);
    expect(selectErd(doc).relations[0]).toMatchObject({ from: userId });
  });

  it('고친 컬럼도 파일의 값으로 되돌린다', () => {
    const { doc, userId } = setup();
    updateErdColumn(doc, userId, { dataType: 'uuid', nullable: true });
    expect(run(doc, SAME)).toEqual([
      ['updated', 'user.id', 'dataType', 'nullable'],
    ]);
  });
});

describe('미리보기를 연 사이 팀원이 고친 ERD에 가져오기', () => {
  /** user만 있는 파일. 그대로면 saved_posting과 관계선을 지운다 */
  const USER_ONLY: ErdImportSource = {
    tables: SAME.tables.slice(0, 1),
    relations: [],
    partial: false,
  };

  /** 미리보기를 연 뒤 팀원이 edit를 하고, 그다음 반영한다 */
  function importAfter(
    edit: (peer: Y.Doc, ids: ReturnType<typeof setup>) => void,
  ) {
    const ids = setup();
    const { doc } = ids;
    const opened = selectErd(doc);
    const peer = peerOf(doc);
    edit(peer, ids);
    merge(doc, peer);
    const plan = planErdImport(selectErd(doc), USER_ONLY, opened);
    applyErdImport(doc, plan, new Map(), ORIGIN);
    merge(doc, peer);
    const { tables, relations } = selectErd(peer);
    expect(selectErd(doc)).toEqual({ tables, relations });
    return {
      kept: plan.kept,
      columns: tables.map(({ name, columns }) => [
        name,
        ...columns.map((each) => each.name),
      ]),
      relations: relations.length,
    };
  }

  it('그 사이 바뀐 것이 없으면 파일에 없는 것을 모두 지운다', () => {
    expect(importAfter(() => undefined)).toEqual({
      kept: [],
      columns: [['user', 'id']],
      relations: 0,
    });
  });

  it('새 테이블 · 컬럼은 남기고, 처음부터 있던 것만 지운다', () => {
    const result = importAfter((peer, { user }) => {
      const team = idOf(addErdTable(peer, { name: 'team' }, AT));
      idOf(addErdColumn(peer, { parent: team, name: 'id' }));
      idOf(addErdColumn(peer, { parent: user, name: 'nick' }));
    });
    expect(result).toEqual({
      kept: ['user.nick', 'team'],
      columns: [
        ['user', 'id', 'nick'],
        ['team', 'id'],
      ],
      relations: 0,
    });
  });

  it('지울 테이블의 컬럼을 고치거나 더했으면 테이블을 관계선까지 통째로 남긴다', () => {
    const whole = {
      kept: ['saved_posting', 'user.id → saved_posting.user_id'],
      relations: 1,
    };
    expect(
      importAfter((peer, { savedUser }) => {
        idOf(updateErdColumn(peer, savedUser, { dataType: 'uuid' }));
      }),
    ).toMatchObject(whole);
    expect(
      importAfter((peer, { saved }) => {
        idOf(addErdColumn(peer, { parent: saved, name: 'memo' }));
      }),
    ).toMatchObject(whole);
  });

  it('이름을 고친 테이블은 남기고, 파일의 테이블은 새로 만든다', () => {
    const { kept, columns } = importAfter((peer, { user }) => {
      idOf(updateErdTable(peer, user, { name: 'member' }));
    });
    expect(kept).toEqual(['member']);
    expect(columns).toEqual([
      ['member', 'id'],
      ['user', 'id'],
    ]);
  });

  it('새 관계선을 이은 컬럼은 남긴다', () => {
    const { kept, relations } = importAfter((peer, { user, saved }) => {
      const nick = idOf(addErdColumn(peer, { parent: user, name: 'nick' }));
      const [column] = selectErd(peer).tables.find(
        ({ id }) => id === saved,
      )!.columns;
      idOf(addErdRelation(peer, { from: column!.id, to: nick }));
    });
    expect(kept).toContain('saved_posting.user_id → user.nick');
    expect(relations).toBe(2);
  });

  it('파일에도 있는 항목을 그 사이 고쳤으면 파일 값으로 바꾼다고 알린다', () => {
    const { doc, userId, saved, savedUser } = setup();
    updateErdColumn(doc, savedUser, { comment: '전부터' });
    const opened = selectErd(doc);
    updateErdColumn(doc, userId, { comment: '방금' });
    updateErdTable(doc, saved, { color: 'red' });
    const plan = planErdImport(selectErd(doc), SAME, opened);
    expect(plan.changes.map(({ name }) => name)).toEqual([
      'user.id',
      'saved_posting.user_id',
    ]);
    expect(plan.overwritten).toEqual(['user.id']);
    expect(plan.kept).toEqual([]);
  });
});
