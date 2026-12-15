import { describe, expect, it } from 'vitest';
import { detectDelimiter, parseCsv } from '@/editors/policy/csv/lib/parse-csv';
import {
  decodeCsv,
  toImportSource,
} from '@/editors/policy/csv/lib/read-csv-file';

describe('CSV 파싱(POL-10)', () => {
  it('따옴표 칸 안의 쉼표 · 줄바꿈 · 이스케이프한 따옴표를 지킨다', () => {
    expect(
      parseCsv(
        '코드,정의\r\nA-1,"만 14세, 이상"\nA-2,"두 줄\n정의"\nA-3,"""인용"""\n',
      ),
    ).toEqual([
      ['코드', '정의'],
      ['A-1', '만 14세, 이상'],
      ['A-2', '두 줄\n정의'],
      ['A-3', '"인용"'],
    ]);
  });

  it('빈 줄은 빈 행으로 남기고 파일 끝 줄바꿈은 행을 만들지 않는다', () => {
    expect(parseCsv('A-1,가입\n\nA-2,탈퇴\r\n')).toEqual([
      ['A-1', '가입'],
      [''],
      ['A-2', '탈퇴'],
    ]);
    expect(parseCsv('')).toEqual([]);
  });

  it('구분자는 첫 줄에서 쉼표 · 탭 · 세미콜론 중 많은 것으로 정한다', () => {
    expect(detectDelimiter('코드\t이름\t정의\nA,"b,c",d')).toBe('\t');
    expect(detectDelimiter('코드;이름\n')).toBe(';');
    expect(detectDelimiter('코드')).toBe(',');
    expect(parseCsv('A-1;가입')).toEqual([['A-1', '가입']]);
  });

  it('UTF-8(BOM)과 EUC-KR을 읽는다', () => {
    const utf8 = new TextEncoder().encode('﻿코드,이름');
    expect(decodeCsv(utf8.buffer)).toBe('코드,이름');
    const eucKr = new Uint8Array([0xc4, 0xda, 0xb5, 0xe5]);
    expect(decodeCsv(eucKr.buffer)).toBe('코드');
  });

  it('첫 줄을 열 이름으로 쓰면 첫 줄을 뗀다', () => {
    const rows = [['코드'], ['A-1']];
    expect(toImportSource(rows, true)).toEqual({
      header: ['코드'],
      rows: [['A-1']],
    });
    expect(toImportSource(rows, false)).toEqual({ header: [], rows });
  });
});
