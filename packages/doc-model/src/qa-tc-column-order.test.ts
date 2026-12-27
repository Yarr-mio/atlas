import { describe, expect, it } from 'vitest';
import type * as Y from 'yjs';
import { addQaTcColumn } from './qa-tc-commands.ts';
import {
  addQaTcEnvColumn,
  convertQaTcColumnToEnv,
} from './qa-tc-env-commands.ts';
import {
  defaultQaTcContent,
  encodeQaTcDoc,
  qaTcDocFromContent,
  qaTcDocFromState,
} from './qa-tc-import.ts';
import { projectQaTc } from './qa-tc-structure.ts';
import { importQaTcSheets } from './qa-tc-xlsx-import.ts';

function defaultDocument() {
  const content = defaultQaTcContent();
  return { doc: qaTcDocFromContent(content), sheet: content.sheets[0]! };
}

function columnIdsOf(doc: Y.Doc) {
  return projectQaTc(doc).sheets[0]!.columns.map((column) => column.id);
}

describe('TC 열 순서', () => {
  it('환경 열 뒤에 추가한 열은 누른 순서대로 끝에 쌓인다', () => {
    const { doc, sheet } = defaultDocument();
    const before = sheet.columns.map((column) => column.id);
    const [iphone, first, second, android] = Array.from({ length: 4 }, () =>
      crypto.randomUUID(),
    ) as [string, string, string, string];
    addQaTcEnvColumn(doc, { sheetId: sheet.id, id: iphone, name: 'iPhone' });
    addQaTcColumn(doc, { sheetId: sheet.id, id: first });
    addQaTcColumn(doc, { sheetId: sheet.id, id: second });
    addQaTcEnvColumn(doc, { sheetId: sheet.id, id: android, name: 'Android' });
    expect(columnIdsOf(doc)).toEqual([
      ...before,
      iphone,
      first,
      second,
      android,
    ]);
    expect(columnIdsOf(qaTcDocFromState(encodeQaTcDoc(doc)))).toEqual(
      columnIdsOf(doc),
    );
  });

  it('결과 열이 있는 시트를 가져온 뒤 추가한 열도 끝에 들어가고 값은 그대로다', () => {
    const { doc } = defaultDocument();
    const imported = defaultQaTcContent().sheets[0]!;
    const env = crypto.randomUUID();
    imported.name = '가져온 시트';
    imported.columns.push({
      id: env,
      label: '',
      title: 'Android',
      kind: 'env_result',
    });
    imported.rows[0]!.cells = {
      [imported.columns[0]!.id]: '내용',
      [env]: 'pass',
    };
    importQaTcSheets(doc, { sheets: [imported], defaultSheetId: null });
    const added = crypto.randomUUID();
    addQaTcColumn(doc, { sheetId: imported.id, id: added });
    const projected = projectQaTc(doc).sheets.find(
      (item) => item.id === imported.id,
    )!;
    expect(projected.columns.map((column) => column.id)).toEqual([
      ...imported.columns.map((column) => column.id),
      added,
    ]);
    expect(projected.rows[0]!.cells).toEqual(imported.rows[0]!.cells);
  });

  it('일반 열을 결과 열로 전환해도 자리가 바뀌지 않는다', () => {
    const { doc, sheet } = defaultDocument();
    const before = columnIdsOf(doc);
    convertQaTcColumnToEnv(doc, {
      sheetId: sheet.id,
      columnId: sheet.columns[0]!.id,
    });
    expect(columnIdsOf(doc)).toEqual(before);
  });
});
