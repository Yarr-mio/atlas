import { randomUUID } from 'node:crypto';
import { checkQaTcDoc, qaTcDocFromContent } from '@polaris/doc-model';
import {
  QA_TC_CELL_MAX,
  QA_TC_COLUMN_LIMIT,
  type QaTcContent,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import {
  createWorkbook,
  firstSheet,
  newCase,
  useQaTcContext,
} from './support/qa-tc-fixture.ts';

const BIG_ROW_COUNT = 30;
const c = useQaTcContext();

function oversizedContent(content: QaTcContent): QaTcContent {
  const big = structuredClone(content);
  const sheet = big.sheets[0];
  if (!sheet) {
    throw new Error('시트 없음');
  }
  sheet.columns = Array.from({ length: QA_TC_COLUMN_LIMIT }, () => ({
    id: randomUUID(),
    label: '',
    title: '열',
  }));
  sheet.rows = Array.from({ length: BIG_ROW_COUNT }, () => ({
    id: randomUUID(),
    name: '',
    result: null,
    note: '',
    cells: Object.fromEntries(
      sheet.columns.map((column) => [column.id, '가'.repeat(QA_TC_CELL_MAX)]),
    ),
  }));
  return big;
}

describe('TC Y.Doc 상한과 ID 검증', () => {
  it('마지막 시트 삭제와 셀 길이 상한 초과를 거절한다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const { sheet, row, column } = firstSheet(workbook);
    const doc = qaTcDocFromContent(workbook.content);
    const sheetItem = doc.getMap<Y.Map<unknown>>('items').get(sheet.id);
    sheetItem?.set('deleted', true);
    expect(checkQaTcDoc(doc).ok).toBe(false);

    const cellDoc = qaTcDocFromContent(workbook.content);
    cellDoc
      .getMap<Y.Map<unknown>>('items')
      .get(row.id)
      ?.set(`cell:${column.id}`, '가'.repeat(QA_TC_CELL_MAX + 1));
    expect(checkQaTcDoc(cellDoc)).toMatchObject({ ok: false });
  });

  it('열 개수와 문서 크기 상한 초과를 거절한다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const { sheet } = firstSheet(workbook);
    const doc = qaTcDocFromContent(workbook.content);
    doc.transact(() => {
      for (let index = 0; index < QA_TC_COLUMN_LIMIT; index += 1) {
        const item = new Y.Map<string>();
        doc.getMap<Y.Map<string>>('items').set(randomUUID(), item);
        item.set('type', 'qa_tc_column');
        item.set('sheet', sheet.id);
        item.set('label', '');
        item.set('title', '열');
      }
    });
    expect(checkQaTcDoc(doc)).toMatchObject({ ok: false, reason: 'limit' });

    const big = qaTcDocFromContent(oversizedContent(workbook.content));
    expect(checkQaTcDoc(big)).toMatchObject({ ok: false, reason: 'limit' });
  });

  it('잘못된 항목 ID와 없는 시트에 속한 항목을 거절한다', async () => {
    const id = await newCase(c);
    const workbook = await createWorkbook(c, id);
    const doc = qaTcDocFromContent(workbook.content);
    const item = new Y.Map<string>();
    doc.getMap<Y.Map<string>>('items').set('invalid-id', item);
    item.set('type', 'qa_tc_row');
    item.set('sheet', randomUUID());
    item.set('name', '');
    item.set('note', '');
    expect(checkQaTcDoc(doc).ok).toBe(false);
  });
});
