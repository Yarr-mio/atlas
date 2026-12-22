import { describe, expect, it } from 'vitest';
import { defaultQaTcContent, qaTcDocFromContent } from './qa-tc-import.ts';
import { setQaTcColumnType, setQaTcRowLinks } from './qa-tc-column-commands.ts';
import { projectQaTc } from './qa-tc-structure.ts';

describe('TC 열 종류와 행 연결', () => {
  it('열 종류를 Status로 바꾸고 기본 선택지를 둔다', () => {
    const content = defaultQaTcContent();
    const doc = qaTcDocFromContent(content);
    const sheet = content.sheets[0]!;
    setQaTcColumnType(doc, {
      sheetId: sheet.id,
      columnId: sheet.columns[0]!.id,
      columnType: 'status',
    });
    const column = projectQaTc(doc).sheets[0]!.columns[0]!;
    expect(column.type).toBe('status');
    expect(column.options?.map((option) => option.label)).toEqual([
      '할 일',
      '진행 중',
      '성공',
      '실패',
    ]);
  });

  it('행 연결을 저장하고 투영한다', () => {
    const content = defaultQaTcContent();
    const doc = qaTcDocFromContent(content);
    const sheet = content.sheets[0]!;
    const devDocId = '0193f6b0-0000-7000-8000-000000000099';
    setQaTcRowLinks(doc, {
      sheetId: sheet.id,
      rowId: sheet.rows[0]!.id,
      links: [{ kind: 'dev_doc', devDocId }],
    });
    expect(projectQaTc(doc).sheets[0]!.rows[0]!.links).toEqual([
      { kind: 'dev_doc', devDocId },
    ]);
  });
});
