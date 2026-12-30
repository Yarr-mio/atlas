import {
  canonicalJson,
  ensureSchemaVersion,
  selectCanvasNodes,
  selectErd,
} from '@polaris/doc-model';
import type { ErdEditOp } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { applyErdOps } from '@/modules/dev-doc/erd-agent-ops.ts';
import { applyInverseOps } from '@/modules/document/document-inverse-ops.ts';

const USERS_AND_ORDERS: ErdEditOp[] = [
  {
    op: 'add_table',
    name: 'users',
    comment: '회원',
    columns: [
      { name: 'id', dataType: 'uuid', pk: true },
      { name: 'email', dataType: 'text', unique: true, comment: '로그인' },
    ],
  },
  { op: 'add_table', name: 'orders', columns: [{ name: 'id', pk: true }] },
  { op: 'add_column', table: 'orders', name: 'user_id', dataType: 'uuid' },
  {
    op: 'add_relation',
    foreignKey: { table: 'orders', column: 'user_id' },
    references: { table: 'users', column: 'id' },
    onDelete: 'cascade',
  },
];

function newDoc(ops: readonly ErdEditOp[] = []): Y.Doc {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  applyErdOps(doc, ops);
  return doc;
}

const tableOf = (doc: Y.Doc, name: string) =>
  selectErd(doc).tables.find((table) => table.name === name)!;
const columnOf = (doc: Y.Doc, table: string, name: string) =>
  tableOf(doc, table).columns.find((column) => column.name === name)!;

describe('applyErdOps', () => {
  it('테이블 · 컬럼 · 관계를 한 번에 만들고 같은 요청의 이름으로 잇는다', () => {
    const doc = newDoc(USERS_AND_ORDERS);

    expect(tableOf(doc, 'users')).toMatchObject({ comment: '회원' });
    expect(columnOf(doc, 'users', 'email')).toMatchObject({
      unique: true,
      nullable: false,
      comment: '로그인',
    });
    expect(selectErd(doc).relations).toMatchObject([
      {
        from: columnOf(doc, 'users', 'id').id,
        to: columnOf(doc, 'orders', 'user_id').id,
        cardinality: 'one_to_many',
        onDelete: 'cascade',
      },
    ]);
  });

  it('연산마다 다룬 항목의 id를 돌려준다', () => {
    const doc = newDoc();
    const { items } = applyErdOps(doc, USERS_AND_ORDERS);

    expect(items.map(({ op }) => op)).toEqual(
      USERS_AND_ORDERS.map(({ op }) => op),
    );
    expect(items[0]?.id).toBe(tableOf(doc, 'users').id);
    expect(items[2]?.id).toBe(columnOf(doc, 'orders', 'user_id').id);
  });

  it('수정에서 보내지 않은 칸은 그대로 두고, id로도 가리킨다', () => {
    const doc = newDoc(USERS_AND_ORDERS);
    const { id } = columnOf(doc, 'users', 'email');

    applyErdOps(doc, [
      { op: 'update_column', table: 'users', column: id, name: 'login_email' },
      { op: 'update_table', table: 'users', name: 'members' },
    ]);

    expect(columnOf(doc, 'members', 'login_email')).toMatchObject({
      id,
      unique: true,
      comment: '로그인',
    });
    expect(tableOf(doc, 'members').comment).toBe('회원');
  });

  it('관계를 고치고 지운다', () => {
    const doc = newDoc(USERS_AND_ORDERS);
    const ends = {
      foreignKey: { table: 'orders', column: 'user_id' },
      references: { table: 'users', column: 'id' },
    };

    applyErdOps(doc, [{ op: 'update_relation', ...ends, onDelete: null }]);
    expect(selectErd(doc).relations).toMatchObject([
      { cardinality: 'one_to_many', onDelete: null },
    ]);
    applyErdOps(doc, [{ op: 'delete_relation', ...ends }]);
    expect(selectErd(doc).relations).toEqual([]);
  });

  it('새 테이블은 있던 테이블과도 서로도 겹치지 않게 놓는다', () => {
    const doc = newDoc(USERS_AND_ORDERS);
    applyErdOps(
      doc,
      ['a', 'b', 'c'].map((name) => ({ op: 'add_table' as const, name })),
    );

    const spots = selectCanvasNodes(doc).map(({ x, y }) => `${x},${y}`);
    expect(new Set(spots).size).toBe(5);
    const old = selectCanvasNodes(doc).slice(0, 2);
    const added = selectCanvasNodes(doc).slice(2);
    expect(Math.min(...added.map(({ y }) => y))).toBeGreaterThan(
      Math.max(...old.map(({ y }) => y)),
    );
  });

  it.each<[string, ErdEditOp, string]>([
    [
      '없는 테이블',
      { op: 'add_column', table: 'nope', name: 'id' },
      "ops[0] add_column: 테이블 'nope'",
    ],
    ['겹치는 이름', { op: 'add_table', name: 'users' }, '이미 있는 이름'],
    ['이미 있는 관계', USERS_AND_ORDERS[3]!, 'update_relation으로 고치세요'],
    [
      '반대 방향으로 이미 이은 관계',
      {
        op: 'add_relation',
        foreignKey: { table: 'users', column: 'id' },
        references: { table: 'orders', column: 'user_id' },
      },
      '반대 방향',
    ],
    [
      '자기 자신을 가리키는 컬럼',
      {
        op: 'add_relation',
        foreignKey: { table: 'users', column: 'id' },
        references: { table: 'users', column: 'id' },
      },
      '서로 다른 컬럼',
    ],
    [
      '없는 관계',
      {
        op: 'delete_relation',
        foreignKey: { table: 'users', column: 'email' },
        references: { table: 'orders', column: 'id' },
      },
      '관계를 찾을 수 없습니다',
    ],
  ])('%s은(는) 몇 번째 연산인지와 함께 거절한다', (_, op, message) => {
    const doc = newDoc(USERS_AND_ORDERS);
    expect(() => applyErdOps(doc, [op])).toThrow(message);
  });

  it('빈 기본값은 웹처럼 없음으로 저장한다', () => {
    const doc = newDoc([
      {
        op: 'add_table',
        name: 'a',
        columns: [
          { name: 'x', defaultValue: '' },
          { name: 'y', defaultValue: '0' },
        ],
      },
      { op: 'update_column', table: 'a', column: 'y', defaultValue: ' ' },
    ]);
    expect(
      tableOf(doc, 'a').columns.map(({ defaultValue }) => defaultValue),
    ).toEqual([null, null]);
  });

  it('추가 · 수정 · 삭제가 섞인 변경을 역연산으로 처음과 같게 되돌린다', () => {
    const doc = newDoc(USERS_AND_ORDERS);
    const before = canonicalJson(selectErd(doc));

    const { inverseOps } = applyErdOps(doc, [
      { op: 'add_table', name: 'items', columns: [{ name: 'id' }] },
      { op: 'update_table', table: 'items', comment: '상품' },
      { op: 'update_column', table: 'users', column: 'email', nullable: true },
      { op: 'update_column', table: 'users', column: 'email', comment: '' },
      { op: 'delete_table', table: 'orders' },
    ]);
    expect(selectErd(doc).tables.map(({ name }) => name)).toEqual([
      'users',
      'items',
    ]);

    applyInverseOps(doc, inverseOps);
    expect(canonicalJson(selectErd(doc))).toBe(before);
  });

  it('AI가 만든 테이블에 나중에 컬럼이 더해지면 되돌리기를 거절한다', () => {
    const doc = newDoc();
    const { inverseOps } = applyErdOps(doc, [{ op: 'add_table', name: 'a' }]);
    applyErdOps(doc, [{ op: 'add_column', table: 'a', name: 'later' }]);

    expect(() => applyInverseOps(doc, inverseOps)).toThrow(
      '나중에 추가되어 되돌릴 수 없습니다',
    );
  });

  it('바뀌는 것이 없는 수정은 역연산을 남기지 않는다', () => {
    const doc = newDoc(USERS_AND_ORDERS);
    const { inverseOps } = applyErdOps(doc, [
      { op: 'update_table', table: 'users', comment: '회원' },
    ]);
    expect(inverseOps).toEqual([]);
  });
});
