import { describe, expect, it } from 'vitest';
import { defaultQaTcContent } from '@polaris/doc-model';
import { qaTcExportSheets } from '@/features/qa/lib/qa-tc-xlsx-export';
import { qaTcXlsxBytes } from '@/features/qa/lib/qa-tc-xlsx-write';

describe('qaTcExportSheets', () => {
  it('한 줄 머리와 행 값을 만든다', () => {
    const sheets = qaTcExportSheets(defaultQaTcContent());
    expect(sheets[0]?.rows[0]?.[0]).toBe('행 이름');
    expect(sheets[0]?.rows[0]).toContain('테스트 항목');
    expect(qaTcXlsxBytes(sheets).byteLength).toBeGreaterThan(0);
  });

  it('Select 칸은 선택지 이름으로 내보낸다', () => {
    const content = defaultQaTcContent();
    const sheet = content.sheets[0]!;
    const column = sheet.columns[1]!;
    column.type = 'select';
    column.options = [{ id: 'happy_path', label: 'Happy Path' }];
    sheet.rows[0]!.cells[column.id] = 'happy_path';
    const sheets = qaTcExportSheets(content);
    expect(sheets[0]?.rows[1]?.[2]).toBe('Happy Path');
  });

  it('환경별 결과 열이 일반 열 사이에 있어도 시트 순서대로 내보낸다', () => {
    const content = defaultQaTcContent();
    const sheet = content.sheets[0]!;
    const [first, env, last] = sheet.columns;
    env!.title = 'Android';
    env!.kind = 'env_result';
    sheet.rows[0]!.cells = {
      [first!.id]: '앞',
      [env!.id]: 'pass',
      [last!.id]: '뒤',
    };
    const [head, row] = qaTcExportSheets(content)[0]!.rows;
    expect(head!.slice(1, 4)).toEqual([first!.title, 'Android', last!.title]);
    expect(row!.slice(1, 4)).toEqual(['앞', '성공', '뒤']);
  });
});
