import { describe, expect, it } from 'vitest';
import {
  QA_TC_CELL_MAX,
  QA_TC_OPERATION_LIMIT,
  QaTcContent,
  qaTcColumnLabel,
} from './qa-tc.ts';
import { PatchQaTcWorkbookInput } from './qa-tc-operation.ts';

const ID = '0193f6b0-0000-7000-8000-000000000001';

describe('qaTcColumnLabel', () => {
  it('label이 있으면 그대로 쓰고 비면 열 순서 문자를 쓴다', () => {
    expect(qaTcColumnLabel(0, '번호')).toBe('번호');
    expect(qaTcColumnLabel(0, '')).toBe('A');
    expect(qaTcColumnLabel(1, '  ')).toBe('B');
    expect(qaTcColumnLabel(25, '')).toBe('Z');
    expect(qaTcColumnLabel(26, '')).toBe('AA');
    expect(qaTcColumnLabel(27, '')).toBe('AB');
  });
});

describe('PatchQaTcWorkbookInput', () => {
  const base = {
    lockToken: 'token',
    baseVersion: 1,
    requestId: ID,
  };

  it('셀 변경을 받는다', () => {
    expect(
      PatchQaTcWorkbookInput.safeParse({
        ...base,
        operations: [
          {
            type: 'set_cell',
            sheetId: ID,
            rowId: ID,
            columnId: ID,
            value: '한글',
          },
        ],
      }).success,
    ).toBe(true);
  });

  it('셀 2000자 초과와 변경 500개 초과를 거절한다', () => {
    const cell = {
      type: 'set_cell',
      sheetId: ID,
      rowId: ID,
      columnId: ID,
      value: '가'.repeat(QA_TC_CELL_MAX + 1),
    };
    expect(
      PatchQaTcWorkbookInput.safeParse({ ...base, operations: [cell] }).success,
    ).toBe(false);
    const note = {
      type: 'set_note',
      sheetId: ID,
      rowId: ID,
      note: '',
    };
    expect(
      PatchQaTcWorkbookInput.safeParse({
        ...base,
        operations: Array.from(
          { length: QA_TC_OPERATION_LIMIT + 1 },
          () => note,
        ),
      }).success,
    ).toBe(false);
  });
});

describe('QaTcContent', () => {
  it('시트가 없으면 거절한다', () => {
    expect(QaTcContent.safeParse({ sheets: [] }).success).toBe(false);
  });
});
