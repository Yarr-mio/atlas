import {
  addErdRelation,
  applyErdImport,
  checkDocument,
  type ErdImportSource,
  planErdImport,
  projectFixedDoc,
  selectErd,
  updateErdRelation,
} from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import {
  layoutTables,
  tableSizesAfter,
} from '@/editors/erd/exchange/lib/import-layout';
import { parseDbml } from '@/editors/erd/exchange/lib/parse-dbml';
import { parsePrisma } from '@/editors/erd/exchange/lib/parse-prisma';
import { createErdModelSelector } from '@/editors/erd/lib/erd-model';
import { relationEnds } from '@/editors/erd/relations/lib/relation-ends';
import { idOf, newErdDoc } from '@/editors/erd/testing/erd-seed';

/** 항목 이름 → 서버가 "바뀜" 배지에 쓰는 계약 */
function contracts(doc: Y.Doc): Map<string, string> {
  const check = checkDocument(doc, 'erd');
  if (!check.ok) {
    throw new Error(check.paths.join());
  }
  return new Map(
    projectFixedDoc(check.content, 'erd', (content) => content).map(
      ({ label, content }) => [label, content],
    ),
  );
}

/** edit 전후로 계약이 바뀐 테이블 · 컬럼 */
function changedBy(doc: Y.Doc, edit: () => void): string[] {
  const before = contracts(doc);
  edit();
  return [...contracts(doc)]
    .filter(([label, content]) => before.get(label) !== content)
    .map(([label]) => label);
}

function bring(doc: Y.Doc, source: ErdImportSource) {
  const erd = selectErd(doc);
  const plan = planErdImport(erd, source);
  applyErdImport(doc, plan, layoutTables(tableSizesAfter(erd, plan), []));
}

const dbml = (userId = '', savedUser = '', after = '') =>
  parseDbml(`Table user {
  id uuid [pk${userId}]
}
Table saved {
  id uuid [pk]
  user_id uuid [not null${savedUser}]
}
${after}`).source;

const prisma = (list: string, own: string) =>
  parsePrisma(`model user {
  id String @id @db.Uuid
  ${list}
}
model saved {
  id String @id @db.Uuid
  user_id String @db.Uuid ${own}
}`).source;

const PRISMA_OWN = 'user user @relation(fields: [user_id], references: [id])';
const FOREIGN_KEY_SIDE = ['saved', 'saved.user_id'];

/** 관계선 없이 넣은 문서 */
function setup(source = dbml()) {
  const doc = newErdDoc();
  bring(doc, source);
  const column = (table: string, name: string) =>
    selectErd(doc)
      .tables.find((each) => each.name === table)!
      .columns.find((each) => each.name === name)!.id;
  return { doc, userId: column('user', 'id'), key: column('saved', 'user_id') };
}

describe('관계선의 외래키 쪽은 저장 계약(RelationCells의 to)과 같다', () => {
  it.each([
    ['외래키 컬럼의 ref: >', dbml('', ', ref: > user.id')],
    ['외래키 컬럼의 ref: -', dbml('', ', ref: - user.id')],
    ['가리켜지는 컬럼의 ref: <', dbml(', ref: < saved.user_id')],
    ['Ref: >', dbml('', '', 'Ref: saved.user_id > user.id')],
    ['Ref: <', dbml('', '', 'Ref: user.id < saved.user_id')],
  ])('DBML %s', (_, source) => {
    const { doc, userId, key } = setup();
    expect(changedBy(doc, () => bring(doc, source))).toEqual(FOREIGN_KEY_SIDE);
    expect(selectErd(doc).relations).toMatchObject([{ from: userId, to: key }]);
  });

  it.each([
    ['1:N', '', 'saveds saved[]'],
    ['1:1', '@unique', 'saved saved?'],
  ])('Prisma %s', (_, unique, list) => {
    const { doc, userId, key } = setup(prisma('', unique));
    const source = prisma(list, `${unique}\n  ${PRISMA_OWN}`);
    expect(changedBy(doc, () => bring(doc, source))).toEqual(FOREIGN_KEY_SIDE);
    expect(selectErd(doc).relations).toMatchObject([{ from: userId, to: key }]);
  });

  it('화면에서 어느 쪽부터 이어도 같고, 방향을 바꾸면 외래키 쪽도 옮겨 간다', () => {
    for (const reversed of [false, true]) {
      const { doc, userId, key } = setup();
      const [start, end] = reversed ? [key, userId] : [userId, key];
      const ends = relationEnds(createErdModelSelector()(doc), start, end)!;
      let id = '';
      const link = () => {
        id = idOf(addErdRelation(doc, ends));
      };
      expect(changedBy(doc, link)).toEqual(FOREIGN_KEY_SIDE);
      const swap = () =>
        updateErdRelation(doc, id, { from: ends.to, to: ends.from });
      expect(changedBy(doc, swap)).toEqual([
        'user',
        'user.id',
        ...FOREIGN_KEY_SIDE,
      ]);
      const cards = [...createErdModelSelector()(doc).cards.values()];
      expect(
        cards.flatMap(({ columns }) =>
          columns.flatMap((each) => (each.fk ? each.id : [])),
        ),
      ).toEqual([userId]);
    }
  });
});
