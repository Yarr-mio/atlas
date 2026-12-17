import { POLICY_ROW_LIMIT } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { checkDocument } from './json.ts';
import { setPolicyCell } from './policy-cell-commands.ts';
import { importPolicyCsv } from './policy-import-commands.ts';
import { classifyPolicyImport } from './policy-import-plan.ts';
import {
  selectPolicySummary,
  selectPolicyTableTitles,
} from './policy-selectors.ts';
import { newDoc, setup, table } from './policy-test-fixture.ts';
import { projectDocument } from './projection.ts';
import { itemsOf } from './structure.ts';

const ORIGIN = {};

/** 표 하나: 행 0 = A-1, 행 1 = A-2, 행 2 = 빈 코드 */
function withCodes() {
  const fixture = setup();
  const [code, name] = fixture.columnIds;
  setPolicyCell(
    fixture.doc,
    { rowId: fixture.rowIds[0]!, columnId: code! },
    'A-1',
  );
  setPolicyCell(
    fixture.doc,
    { rowId: fixture.rowIds[0]!, columnId: name! },
    '가입',
  );
  setPolicyCell(
    fixture.doc,
    { rowId: fixture.rowIds[1]!, columnId: code! },
    'A-2',
  );
  return fixture;
}

describe('정책 CSV 가져오기 판정(POL-10)', () => {
  it('행마다 새 행 / 코드 겹침 / 잘못된 행을 가른다. 겹침은 가져올 표의 정책 코드로 본다', () => {
    const { doc, tableId, rowIds } = withCodes();
    const statuses = classifyPolicyImport(table(doc, tableId), {
      header: ['코드', '이름'],
      rows: [
        ['A-1', '새 가입'],
        [' A-3 ', '탈퇴'],
        ['', ''],
        ['', '코드 없음'],
        ['A-3', '파일 안 중복'],
        ['A-4', '이름', '넘침'],
        ['A-2'],
      ],
    });
    expect(statuses).toEqual([
      { kind: 'conflict', rowId: rowIds[0] },
      { kind: 'new' },
      { kind: 'invalid', reason: 'empty' },
      { kind: 'invalid', reason: 'no_code' },
      { kind: 'invalid', reason: 'duplicate' },
      { kind: 'invalid', reason: 'too_wide' },
      { kind: 'conflict', rowId: rowIds[1] },
    ]);
  });

  it('새 표는 겹침이 없고 첫 열이 정책 코드다', () => {
    expect(
      classifyPolicyImport(undefined, {
        header: [],
        rows: [
          ['A-1', '가입'],
          ['', '코드 없음'],
        ],
      }),
    ).toEqual([{ kind: 'new' }, { kind: 'invalid', reason: 'no_code' }]);
  });
});

describe('정책 CSV 가져오기 명령(POL-10)', () => {
  it('기존 표: 새 행은 끝에 더하고, 겹친 행은 고른 것만 덮어쓰고, 실행 취소 한 번에 되돌린다', () => {
    const { doc, tableId, rowIds, columnIds } = withCodes();
    const before = table(doc, tableId);
    const undo = new Y.UndoManager(itemsOf(doc), {
      trackedOrigins: new Set([ORIGIN]),
    });
    const result = importPolicyCsv(
      doc,
      {
        target: { tableId },
        source: {
          header: [],
          rows: [
            ['A-1', '덮어쓴 가입'],
            ['A-2', '건너뛸 행'],
            ['A-9', '새 행', '세부', '소개', '정의', '여섯째'],
            [],
          ],
        },
        overwrite: new Set([0]),
      },
      ORIGIN,
    );
    const [code, name] = columnIds;
    const after = table(doc, tableId);
    expect(result).toEqual({
      tableId,
      addedRowIds: [after.rows[3]!.id],
      overwrittenRowIds: [rowIds[0]],
    });
    expect(after.rows.map((row) => row.cells[name!] ?? '')).toEqual([
      '덮어쓴 가입',
      '',
      '',
      '새 행',
    ]);
    expect(after.rows[1]!.cells[code!]).toBe('A-2');
    expect(after.columns.map((column) => column.title).at(-1)).toBe('열 6');
    expect(after.rows[3]!.cells[after.columns[5]!.id]).toBe('여섯째');
    expect(checkDocument(doc, 'policy').ok).toBe(true);

    undo.undo();
    expect(table(doc, tableId)).toEqual(before);
  });

  it('덮어쓴 행에만 덮어쓰기 표시(reviewMark)가 투영되고, 같은 글로 다시 덮어써도 표시가 새로 바뀐다(TR-7 ②)', () => {
    const { doc, tableId, rowIds } = withCodes();
    const marks = () => {
      const check = checkDocument(doc, 'policy');
      if (!check.ok) {
        throw new Error(check.paths.join(','));
      }
      const anchors = projectDocument(check.content, 'policy').anchors;
      return rowIds.map(
        (id) => anchors.find((anchor) => anchor.itemKey === id)?.reviewMark,
      );
    };
    const overwrite = () =>
      importPolicyCsv(doc, {
        target: { tableId },
        source: {
          header: [],
          rows: [
            ['A-1', '가입'],
            ['A-2', '탈퇴'],
          ],
        },
        overwrite: new Set([0]),
      });
    expect(marks()).toEqual([null, null, null]);
    overwrite();
    const [first, ...rest] = marks();
    expect(first).toEqual(expect.any(String));
    expect(rest).toEqual([null, null]);
    overwrite();
    expect(marks()[0]).not.toBe(first);
  });

  it('덮어쓰기는 CSV 열의 칸만 바꾸고 빈 값은 지운다', () => {
    const { doc, tableId, rowIds, columnIds } = withCodes();
    const [, name, detail] = columnIds;
    setPolicyCell(doc, { rowId: rowIds[0]!, columnId: detail! }, '그대로');
    importPolicyCsv(doc, {
      target: { tableId },
      source: { header: ['코드', '이름'], rows: [['A-1', '']] },
      overwrite: new Set([0]),
    });
    const row = table(doc, tableId).rows[0]!;
    expect(row.cells[name!]).toBeUndefined();
    expect(row.cells[detail!]).toBe('그대로');
  });

  it('덮어쓰기는 평문을 줄마다 문단으로 넣는다', () => {
    const { doc, tableId, columnIds } = withCodes();
    const [, name] = columnIds;
    importPolicyCsv(doc, {
      target: { tableId },
      source: { header: ['코드', '이름'], rows: [['A-1', '첫 줄\n둘째 줄']] },
      overwrite: new Set([0]),
    });
    const row = table(doc, tableId).rows[0]!;
    expect(row.cells[name!]).toBe('첫 줄\n둘째 줄');
    expect(row.blocks[name!]).toEqual([
      {
        type: 'paragraph',
        attrs: {},
        content: [{ type: 'text', text: '첫 줄' }],
      },
      {
        type: 'paragraph',
        attrs: {},
        content: [{ type: 'text', text: '둘째 줄' }],
      },
    ]);
  });

  it('새 표: 열 이름을 기본 열 자리에 쓰고, 빈 행 없이 CSV 행만 넣는다', () => {
    const doc = newDoc();
    const result = importPolicyCsv(doc, {
      target: { newTable: { title: '가져온 표', at: { x: 0, y: 0 } } },
      source: {
        header: ['코드', '', '세부'],
        rows: [['P-1', '가입', '만 14세 이상']],
      },
      overwrite: new Set(),
    });
    const view = table(doc, result!.tableId);
    expect(view.columns).toMatchObject([
      { title: '코드', role: 'code' },
      { title: '정책명', role: 'name' },
      { title: '세부' },
      { title: '소개' },
      { title: '정책 정의' },
    ]);
    expect(view.rows.map((row) => Object.values(row.cells))).toEqual([
      ['P-1', '가입', '만 14세 이상'],
    ]);
    expect(selectPolicyTableTitles(doc)).toEqual([
      { id: result!.tableId, title: '가져온 표' },
    ]);
  });

  it('행 한도(POL-6)를 넘으면 아무것도 쓰지 않는다', () => {
    const doc = newDoc();
    const rows = Array.from({ length: POLICY_ROW_LIMIT + 1 }, (_, index) => [
      `P-${index}`,
    ]);
    const target = { newTable: { title: '큰 표', at: { x: 0, y: 0 } } };
    expect(
      importPolicyCsv(doc, {
        target,
        source: { header: [], rows },
        overwrite: new Set(),
      }),
    ).toBeNull();
    expect(selectPolicySummary(doc)).toMatchObject({
      tableCount: 0,
      rowCount: 0,
    });

    const result = importPolicyCsv(doc, {
      target,
      source: { header: [], rows: rows.slice(1) },
      overwrite: new Set(),
    });
    expect(result?.addedRowIds).toHaveLength(POLICY_ROW_LIMIT);
  });

  it('없는 표에는 가져오지 않는다', () => {
    expect(
      importPolicyCsv(newDoc(), {
        target: { tableId: crypto.randomUUID() },
        source: { header: [], rows: [['A-1']] },
        overwrite: new Set(),
      }),
    ).toBeNull();
  });
});
