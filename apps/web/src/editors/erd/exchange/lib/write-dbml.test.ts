import {
  applyErdImport,
  ensureSchemaVersion,
  type ErdImportSource,
  planErdImport,
  selectErd,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { NEW_COLUMN } from '@/editors/erd/exchange/lib/import-draft';
import { parseDbml } from '@/editors/erd/exchange/lib/parse-dbml';
import { writeDbml } from '@/editors/erd/exchange/lib/write-dbml';

const SOURCE: ErdImportSource = {
  tables: [
    {
      name: 'user',
      comment: 'it\'s\n두 줄 \\ "따옴표"',
      columns: [
        { ...NEW_COLUMN, name: 'id', dataType: 'uuid', pk: true },
        { ...NEW_COLUMN, name: 'legacy', pk: true, nullable: true },
        {
          ...NEW_COLUMN,
          name: 'state',
          dataType: 'character varying(20)',
          unique: true,
          defaultValue: "'it''s'",
          comment: '상태, [쉼표]',
        },
        { ...NEW_COLUMN, name: 'score', dataType: 'int', defaultValue: '-1.5' },
        {
          ...NEW_COLUMN,
          name: 'createdAt',
          dataType: 'timestamp[]',
          nullable: true,
          defaultValue: 'now()',
        },
      ],
    },
    {
      name: 'note',
      comment: '',
      columns: [
        { ...NEW_COLUMN, name: 'note' },
        { ...NEW_COLUMN, name: 'indexes' },
        { ...NEW_COLUMN, name: '__', defaultValue: "concat(`a`, '\\\\tmp')" },
        { ...NEW_COLUMN, name: 'code', unique: true },
      ],
    },
    { name: 'table', comment: '', columns: [{ ...NEW_COLUMN, name: 'as' }] },
    { name: 'empty', comment: '', columns: [] },
  ],
  relations: [
    {
      // 1 쪽이 PK가 아니고 외래키가 PK인 1:1
      from: { table: 'note', column: 'code' },
      to: { table: 'user', column: 'id' },
      cardinality: 'one_to_one',
      onDelete: null,
    },
    {
      from: { table: 'user', column: 'id' },
      to: { table: 'note', column: 'note' },
      cardinality: 'one_to_many',
      onDelete: 'set_null',
    },
    {
      from: { table: 'user', column: 'id' },
      to: { table: 'note', column: 'indexes' },
      cardinality: 'one_to_one',
      onDelete: null,
    },
    {
      from: { table: 'note', column: 'note' },
      to: { table: 'table', column: 'as' },
      cardinality: 'many_to_many',
      onDelete: 'no_action',
    },
  ],
  partial: false,
};

describe('DBML 내보내기', () => {
  it('내보낸 DBML을 다시 가져오면 바뀔 것이 없다', () => {
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    applyErdImport(doc, planErdImport(selectErd(doc), SOURCE), new Map());
    const erd = selectErd(doc);
    const { source, issues } = parseDbml(writeDbml(erd));
    expect(issues).toEqual([]);
    expect(source).toEqual(SOURCE);
    expect(planErdImport(erd, source).changes).toEqual([]);
  });

  it('사람이 읽을 수 있게 쓴다', () => {
    const { source } = parseDbml('Table a { id int [pk]\n b text }');
    const doc = new Y.Doc();
    applyErdImport(doc, planErdImport(selectErd(doc), source), new Map());
    expect(writeDbml(selectErd(doc))).toBe(
      'Table a {\n  id int [pk]\n  b text\n}\n',
    );
  });
});
