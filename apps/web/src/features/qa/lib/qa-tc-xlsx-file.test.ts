import { describe, expect, it } from 'vitest';
import { convertXlsxSheets } from '@/features/qa/lib/qa-tc-xlsx-convert';
import { readXlsxFile } from '@/features/qa/lib/qa-tc-xlsx-file';
import {
  QA_TC_XLSX_MAX_BYTES,
  xlsxArchiveProblem,
} from '@/features/qa/lib/qa-tc-xlsx-zip';
import { xlsxBytes, xlsxFile } from '@/features/qa/testing/xlsx-fixture';

function ids() {
  let count = 0;
  return () => {
    count += 1;
    return `00000000-0000-4000-8000-${String(count).padStart(12, '0')}`;
  };
}

describe('xlsx 파일 읽기', () => {
  it('정상 파일의 한글, 수식 계산값, 병합 셀, 숨긴 시트를 읽고 차트 시트는 데이터가 없다', async () => {
    const file = xlsxFile([
      {
        name: '한글',
        rows: [
          ['항목', '계산'],
          ['로그인', { formula: '1+2', value: 3 }],
          ['병합', ''],
        ],
        merges: ['A3:B3'],
      },
      { name: '숨김', hidden: 'hidden', rows: [['숨김 제목'], ['숨김 값']] },
      { name: '아주 숨김', hidden: 'veryHidden', rows: [['값']] },
      { name: '차트', chart: true, rows: [] },
    ]);
    const read = await readXlsxFile(file);
    expect(read.error).toBeNull();
    expect(read.sheets.map((sheet) => sheet.name)).toEqual([
      '한글',
      '숨김',
      '아주 숨김',
      '차트',
    ]);
    expect(read.sheets[0]!.data?.[1]).toEqual(['로그인', 3]);
    expect(read.sheets[0]!.data?.[2]).toEqual(['병합', null]);
    expect(read.sheets[3]!.data).toBeUndefined();
    const converted = convertXlsxSheets(read.sheets, 1, ids());
    expect(converted.sheets.map(({ sheet }) => sheet.name)).toEqual([
      '한글',
      '숨김',
      '아주 숨김',
    ]);
  });

  it('세로로 병합된 머리글의 가려진 칸 값은 버리고 첫 칸 값으로 제목을 만든다', async () => {
    const merged = await readXlsxFile(
      xlsxFile([
        {
          name: '세로 병합',
          rows: [
            ['TC', '결과', '', ''],
            ['번호', '안드로이드', '폴드', 'iOS'],
          ],
          merges: ['B1:D1', 'A1:A2'],
        },
      ]),
    );
    expect(merged.sheets[0]!.data?.[1]).toEqual([
      null,
      '안드로이드',
      '폴드',
      'iOS',
    ]);
    expect(
      convertXlsxSheets(merged.sheets, 2, ids()).sheets[0]!.sheet.columns.map(
        (column) => column.title,
      ),
    ).toEqual(['TC', '결과 안드로이드', '결과 폴드', '결과 iOS']);
  });

  it('날짜 서식 셀을 YYYY-MM-DD로 읽고 하루가 밀리지 않는다', async () => {
    const read = await readXlsxFile(
      xlsxFile([
        {
          name: '날짜',
          rows: [
            ['날짜'],
            [{ date: 46013 }],
            [{ date: 46023 }],
            [{ date: 46082 }],
          ],
        },
      ]),
    );
    expect(read.error).toBeNull();
    expect(read.sheets[0]!.data?.[1]?.[0]).toBeInstanceOf(Date);
    const sheet = convertXlsxSheets(read.sheets, 1, ids()).sheets[0]!.sheet;
    const column = sheet.columns[0]!;
    expect(sheet.rows.map((row) => row.cells[column.id])).toEqual([
      '2025-12-22',
      '2026-01-01',
      '2026-03-01',
    ]);
  });

  it('확장자, 빈 파일, 손상 파일, 크기 초과를 거절한다', async () => {
    expect((await readXlsxFile(xlsxFile([], 'tc.xls'))).error).toBe(
      '.xlsx만 가져올 수 있습니다.',
    );
    expect((await readXlsxFile(new File([], 'empty.xlsx'))).error).toBe(
      '빈 파일은 가져올 수 없습니다.',
    );
    expect(
      (await readXlsxFile(new File(['not a zip file content'], 'bad.xlsx')))
        .error,
    ).toContain('손상된 파일');
    const big = new File(
      [new Uint8Array(QA_TC_XLSX_MAX_BYTES + 1)],
      'big.xlsx',
    );
    expect((await readXlsxFile(big)).error).toContain('8 MiB');
  });

  it('압축 해제 후 크기가 상한을 넘는 파일을 거절한다', () => {
    const bytes = xlsxBytes([{ name: '시트', rows: [['항목']] }]);
    const view = new DataView(bytes.buffer);
    for (let offset = 0; offset < bytes.length - 4; offset += 1) {
      if (view.getUint32(offset, true) === 0x02014b50) {
        view.setUint32(offset + 24, 40_000_000, true);
        break;
      }
    }
    expect(xlsxArchiveProblem(bytes.buffer as ArrayBuffer)).toContain(
      '압축을 푼 파일 크기',
    );
  });
});
