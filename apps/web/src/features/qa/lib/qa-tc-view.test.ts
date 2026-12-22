import { describe, expect, it } from 'vitest';
import {
  columnHeadLabel,
  newQaTcSheetInput,
  nextSheetName,
  QA_TC_RESULT_EMPTY_LABEL,
  QA_TC_RESULT_LABEL,
  rowNameLabel,
  syncStatusLabel,
} from './qa-tc-view';

describe('TC 표시', () => {
  it('빈 행 이름은 행 번호를 표시한다', () => {
    expect(rowNameLabel('', 0)).toBe('1');
    expect(rowNameLabel('로그인', 0)).toBe('로그인');
  });

  it('빈 열 머리는 순서의 알파벳을 표시한다', () => {
    expect(columnHeadLabel(0, '')).toBe('A');
    expect(columnHeadLabel(1, '열')).toBe('열');
  });

  it('추가 시트는 기본 열 3개와 빈 행 5개를 가진다', () => {
    const sheet = newQaTcSheetInput('시트2');
    expect(sheet.columns.map((column) => column.title)).toEqual([
      '테스트 항목',
      '절차',
      '기대 결과',
    ]);
    expect(sheet.rows).toHaveLength(5);
  });

  it('다음 시트 이름은 겹치지 않는다', () => {
    expect(
      nextSheetName({
        sheets: [
          { id: crypto.randomUUID(), name: '시트1', columns: [], rows: [] },
          { id: crypto.randomUUID(), name: '시트3', columns: [], rows: [] },
        ],
      }),
    ).toBe('시트4');
  });

  it('결과 문구는 진행 전, 성공, 실패, 진행 중이다', () => {
    expect(QA_TC_RESULT_EMPTY_LABEL).toBe('진행 전');
    expect(QA_TC_RESULT_LABEL).toEqual({
      pass: '성공',
      fail: '실패',
      in_progress: '진행 중',
    });
  });

  it('pending 상태는 반영 중과 반영됨으로 표시한다', () => {
    expect(
      syncStatusLabel({ synced: true, pending: true, disconnected: false }),
    ).toBe('반영 중');
    expect(
      syncStatusLabel({ synced: true, pending: false, disconnected: false }),
    ).toBe('반영됨');
  });
});
