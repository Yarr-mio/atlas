import { describe, expect, it } from 'vitest';
import { convertXlsxSheets } from '@/features/qa/lib/qa-tc-xlsx-convert';

function ids() {
  let count = 0;
  return () => {
    count += 1;
    return `00000000-0000-4000-8000-${String(count).padStart(12, '0')}`;
  };
}

const FIRST_RESULT = '1차 결과';

describe('xlsx 결과와 행 이름', () => {
  it('Pass Fail N/A Block이 섞여도 결과 열로 넣는다', () => {
    const result = convertXlsxSheets(
      [
        {
          name: '결과값',
          data: [
            ['항목', '결과'],
            ['하나', 'Pass'],
            ['둘', 'Fail'],
            ['셋', 'N/A'],
            ['넷', 'Block'],
            ['다섯', 'P'],
            ['여섯', 'F'],
          ],
        },
      ],
      1,
      ids(),
    );
    const sheet = result.sheets[0]!.sheet;
    expect(sheet.columns.map((column) => column.title)).toEqual(['항목']);
    expect(sheet.rows.map((row) => row.result)).toEqual([
      'pass',
      'fail',
      null,
      'in_progress',
      'pass',
      'fail',
    ]);
  });

  it('머리글 2줄이어도 TC ID 다음 데이터 행을 행 이름으로 넣는다', () => {
    const result = convertXlsxSheets(
      [
        {
          name: '두줄',
          data: [
            ['TC ID', '항목', '결과'],
            ['TC-LOGIN-001', '로그인', 'Pass'],
            ['TC-LOGIN-002', '가입', 'N/A'],
          ],
        },
      ],
      2,
      ids(),
    );
    const sheet = result.sheets[0]!.sheet;
    expect(sheet.columns.map((column) => column.title)).toEqual(['항목']);
    expect(sheet.rows.map((row) => row.name)).toEqual([
      'TC-LOGIN-001',
      'TC-LOGIN-002',
    ]);
    expect(sheet.rows.map((row) => row.result)).toEqual(['pass', null]);
  });

  it('제목 행 아래 TC ID와 Pass Fail Block N/A를 행 이름과 결과 후보로 넣는다', () => {
    const result = convertXlsxSheets(
      [
        {
          name: '로그인_초대',
          data: [
            ['로그인 · 초대 테스트 케이스', null, null],
            ['입력 칸 안내', null, null],
            ['TC ID', '대분류', '결과'],
            ['TC-LOGIN-001', '로그인', 'Pass'],
            ['TC-LOGIN-003', '로그인', 'Fail'],
            ['TC-LOGIN-005', '초대', 'Block'],
            ['TC-LOGIN-006', '권한', 'N/A'],
          ],
        },
      ],
      1,
      ids(),
    );
    const sheet = result.sheets[0]!.sheet;
    expect(sheet.rows.map((row) => row.name)).toEqual([
      'TC-LOGIN-001',
      'TC-LOGIN-003',
      'TC-LOGIN-005',
      'TC-LOGIN-006',
    ]);
    expect(sheet.columns.map((column) => column.title)).toEqual(['대분류']);
    expect(sheet.rows.map((row) => row.result)).toEqual([
      'pass',
      'fail',
      'in_progress',
      null,
    ]);
  });

  it('1차 결과 열의 Pass Fail N/A Block은 환경 결과 후보로 제안한다', () => {
    const result = convertXlsxSheets(
      [
        {
          name: '로그인_초대',
          data: [
            ['TC ID', '항목', FIRST_RESULT],
            ['TC-LOGIN-001', '로그인', 'Pass'],
            ['TC-LOGIN-003', '로그인', 'Fail'],
            ['TC-LOGIN-005', '초대', 'Block'],
            ['TC-LOGIN-006', '권한', 'N/A'],
          ],
        },
      ],
      1,
      ids(),
    );
    const preview = result.sheets[0]!;
    const column = preview.sheet.columns.find(
      (item) => item.title === FIRST_RESULT,
    );
    expect(preview.sheet.rows.map((row) => row.name)).toEqual([
      'TC-LOGIN-001',
      'TC-LOGIN-003',
      'TC-LOGIN-005',
      'TC-LOGIN-006',
    ]);
    expect(preview.sheet.columns.map((item) => item.title)).toEqual([
      '항목',
      FIRST_RESULT,
    ]);
    expect(
      preview.candidates.find((item) => item.columnId === column?.id),
    ).toEqual({
      columnId: column?.id,
      convertible: true,
      suggested: true,
    });
  });

  it('ID 열도 행 이름으로 넣는다', () => {
    const result = convertXlsxSheets(
      [
        {
          name: '아이디열',
          data: [
            ['ID', '항목'],
            ['TC-LOGIN-001', '로그인'],
          ],
        },
      ],
      1,
      ids(),
    );
    const sheet = result.sheets[0]!.sheet;
    expect(sheet.columns.map((column) => column.title)).toEqual(['항목']);
    expect(sheet.rows.map((row) => row.name)).toEqual(['TC-LOGIN-001']);
  });
});
