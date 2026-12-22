import { QA_TC_COLUMN_LIMIT, QA_TC_ROW_LIMIT } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { xlsxDateText } from '@/features/qa/lib/qa-tc-xlsx-cells';
import {
  convertXlsxSheets,
  QA_TC_XLSX_EMPTY,
  QA_TC_XLSX_LIMIT,
} from '@/features/qa/lib/qa-tc-xlsx-convert';
import { mapXlsxColumns } from '@/features/qa/lib/qa-tc-xlsx-mapping';

function ids() {
  let count = 0;
  return () => {
    count += 1;
    return `00000000-0000-4000-8000-${String(count).padStart(12, '0')}`;
  };
}

function columnValues(
  sheet: ReturnType<typeof convertXlsxSheets>['sheets'][number]['sheet'],
  title: string,
) {
  const column = sheet.columns.find((item) => item.title === title);
  return sheet.rows.map((row) => row.cells[column?.id ?? ''] ?? '');
}

describe('xlsx 변환', () => {
  it('첫 행을 열 제목으로 쓰고 결과, 비고, 행 이름 열을 고정 칸에 넣는다', () => {
    const result = convertXlsxSheets(
      [
        {
          name: '한글 시트',
          data: [
            ['행 이름', '테스트 항목', '결과', '비고'],
            ['TC-1', '로그인 확인', '성공', '메모'],
            ['TC-2', '로그아웃', ' PASS ', ''],
            ['TC-3', '가입', 'Fail', ''],
            ['TC-4', '탈퇴', 'In Progress', ''],
            ['TC-5', '조회', '', ''],
            ['TC-6', '수정', '진행 전', ''],
            ['TC-7', '삭제', '진행 중', ''],
          ],
        },
      ],
      1,
      ids(),
    );
    expect(result.error).toBeNull();
    const sheet = result.sheets[0]!.sheet;
    expect(sheet.name).toBe('한글 시트');
    expect(sheet.columns.map((column) => column.title)).toEqual([
      '테스트 항목',
    ]);
    expect(sheet.rows.map((row) => row.name)).toEqual([
      'TC-1',
      'TC-2',
      'TC-3',
      'TC-4',
      'TC-5',
      'TC-6',
      'TC-7',
    ]);
    expect(sheet.rows.map((row) => row.result)).toEqual([
      'pass',
      'pass',
      'fail',
      'in_progress',
      null,
      null,
      'in_progress',
    ]);
    expect(sheet.rows[0]!.note).toBe('메모');
    expect(columnValues(sheet, '테스트 항목')[0]).toBe('로그인 확인');
  });

  it('여러 시트를 각각 변환하고 차트 시트와 빈 시트는 제외한다', () => {
    const result = convertXlsxSheets(
      [
        { name: '첫째', data: [['항목'], ['하나']] },
        { name: '차트' },
        { name: '빈 시트', data: [] },
        { name: '숨김', data: [['항목'], ['둘']] },
      ],
      1,
      ids(),
    );
    expect(result.sheets.map(({ sheet }) => sheet.name)).toEqual([
      '첫째',
      '숨김',
    ]);
  });

  it('머리글 2줄이면 위아래 제목을 합치고 병합된 위 제목을 오른쪽 빈 칸에 이어 적용한다', () => {
    const table = [
      ['TC', '결과', '', ''],
      ['', '안드로이드', '폴드', 'iOS'],
      ['로그인', '성공', '실패', '진행 중'],
      ['', '안드로이드 하위', '폴드 하위', 'iOS 하위'],
    ];
    expect(
      mapXlsxColumns(table, 2).columns.map((column) => column.title),
    ).toEqual(['TC', '결과 안드로이드', '결과 폴드', '결과 iOS']);
    const result = convertXlsxSheets([{ name: '환경', data: table }], 2, ids());
    const sheet = result.sheets[0]!.sheet;
    expect(sheet.columns.map((column) => column.title)).toEqual([
      'TC',
      '결과 안드로이드',
      '결과 폴드',
      '결과 iOS',
    ]);
    expect(columnValues(sheet, '결과 안드로이드')).toEqual([
      '성공',
      '안드로이드 하위',
    ]);
    expect(columnValues(sheet, '결과 폴드')).toEqual(['실패', '폴드 하위']);
    expect(columnValues(sheet, '결과 iOS')).toEqual(['진행 중', 'iOS 하위']);
    expect(sheet.rows.every((row) => row.result === null)).toBe(true);
  });

  it('알 수 없는 결과 값은 일반 열로 원문을 보존하고 안내한다', () => {
    const result = convertXlsxSheets(
      [
        {
          name: '결과',
          data: [
            ['항목', '결과'],
            ['하나', '보류'],
          ],
        },
      ],
      1,
      ids(),
    );
    const preview = result.sheets[0]!;
    expect(result.error).toBeNull();
    expect(columnValues(preview.sheet, '결과')).toEqual(['보류']);
    expect(preview.notices.join(' ')).toContain('알 수 없는 값');
  });

  it('결과 열이 여러 개면 일반 열로 원문을 보존한다', () => {
    const result = convertXlsxSheets(
      [
        {
          name: '중복',
          data: [
            ['결과', '항목', '결과'],
            ['성공', '하나', '실패'],
          ],
        },
      ],
      1,
      ids(),
    );
    const preview = result.sheets[0]!;
    expect(preview.sheet.columns.map((column) => column.title)).toEqual([
      '결과',
      '항목',
      '결과',
    ]);
    expect(preview.notices.join(' ')).toContain('여러 개');
  });

  it('환경 하위 행의 값과 순서를 유지한다', () => {
    const result = convertXlsxSheets(
      [
        {
          name: '하위',
          data: [
            ['항목', '환경'],
            ['로그인', ''],
            ['', '안드로이드'],
            [null, ''],
            ['', 'iOS'],
          ],
        },
      ],
      1,
      ids(),
    );
    const sheet = result.sheets[0]!.sheet;
    expect(columnValues(sheet, '항목')).toEqual(['로그인', '', '', '']);
    expect(columnValues(sheet, '환경')).toEqual(['', '안드로이드', '', 'iOS']);
  });

  it('제목 행 아래의 TC ID 열을 행 이름으로 넣고 제목 행은 데이터에서 뺀다', () => {
    const result = convertXlsxSheets(
      [
        {
          name: '로그인_초대',
          data: [
            ['로그인 · 초대 테스트 케이스', null, null],
            [
              '입력 칸: A~L열. 결과는 목록에서 선택(Pass · Fail · Block · N/A). 모두 시험용 가짜 데이터.',
              null,
              null,
            ],
            ['TC ID', '대분류', '비고'],
            ['TC-LOGIN-001', '로그인', ''],
            ['TC-LOGIN-002', null, ''],
            ['TC-LOGIN-003', null, '1차에서 빈 값 전송'],
          ],
        },
      ],
      1,
      ids(),
    );
    const sheet = result.sheets[0]!.sheet;
    expect(sheet.columns.map((column) => column.title)).toEqual(['대분류']);
    expect(sheet.rows.map((row) => row.name)).toEqual([
      'TC-LOGIN-001',
      'TC-LOGIN-002',
      'TC-LOGIN-003',
    ]);
    expect(columnValues(sheet, '대분류')).toEqual(['로그인', '', '']);
    expect(sheet.rows[2]!.note).toBe('1차에서 빈 값 전송');
  });

  it('첫 행의 tc id 열도 행 이름으로 넣는다', () => {
    const result = convertXlsxSheets(
      [
        {
          name: '아이디',
          data: [
            [' tc id ', '항목'],
            ['TC-1', '로그인'],
          ],
        },
      ],
      1,
      ids(),
    );
    const sheet = result.sheets[0]!.sheet;
    expect(sheet.columns.map((column) => column.title)).toEqual(['항목']);
    expect(sheet.rows.map((row) => row.name)).toEqual(['TC-1']);
  });

  it('TC ID와 행 이름 열이 함께 있으면 일반 열로 원문을 보존한다', () => {
    const result = convertXlsxSheets(
      [
        {
          name: '중복',
          data: [
            ['TC ID', '행 이름', '항목'],
            ['TC-1', '첫째', '로그인'],
          ],
        },
      ],
      1,
      ids(),
    );
    const preview = result.sheets[0]!;
    expect(preview.sheet.columns.map((column) => column.title)).toEqual([
      'TC ID',
      '행 이름',
      '항목',
    ]);
    expect(columnValues(preview.sheet, 'TC ID')).toEqual(['TC-1']);
    expect(preview.notices.join(' ')).toContain('행 이름 열이 여러 개');
  });

  it('빈 내용과 상한 초과를 오류로 알린다', () => {
    expect(convertXlsxSheets([{ name: '빈', data: [] }], 1).error).toBe(
      QA_TC_XLSX_EMPTY,
    );
    const rows = Array.from({ length: QA_TC_ROW_LIMIT + 2 }, () => ['값']);
    expect(
      convertXlsxSheets([{ name: '행', data: [['제목'], ...rows] }], 1).error,
    ).toBe(QA_TC_XLSX_LIMIT);
    const wide = Array.from(
      { length: QA_TC_COLUMN_LIMIT + 1 },
      (_, i) => `열${i}`,
    );
    expect(
      convertXlsxSheets([{ name: '열', data: [wide, wide] }], 1).error,
    ).toBe(QA_TC_XLSX_LIMIT);
  });

  it('날짜는 UTC 기준 YYYY-MM-DD로 바꿔 하루가 밀리지 않는다', () => {
    expect(xlsxDateText(new Date('2026-12-22T00:00:00.000Z'))).toBe(
      '2026-12-22',
    );
    expect(xlsxDateText(new Date(Date.UTC(2026, 0, 1)))).toBe('2026-01-01');
    const result = convertXlsxSheets(
      [
        {
          name: '날짜',
          data: [['날짜'], [new Date('2026-03-01T00:00:00.000Z')]],
        },
      ],
      1,
      ids(),
    );
    expect(columnValues(result.sheets[0]!.sheet, '날짜')).toEqual([
      '2026-03-01',
    ]);
  });
});
