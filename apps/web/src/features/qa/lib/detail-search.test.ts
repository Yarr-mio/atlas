import { describe, expect, it } from 'vitest';
import {
  parseQaDetailSearch,
  qaDetailPanel,
  qaDetailSearch,
  qaDetailTab,
} from '@/features/qa/lib/detail-search';

const SHEET = '0193a000-0000-7000-8000-000000000001';
const ROW = '0193a000-0000-7000-8000-000000000002';

describe('parseQaDetailSearch', () => {
  it('아는 탭은 그대로 두고, 없거나 모르는 값은 cases다', () => {
    expect(parseQaDetailSearch({ tab: 'bugs' })).toEqual({ tab: 'bugs' });
    expect(parseQaDetailSearch({ tab: 'progress' })).toEqual({
      tab: 'progress',
    });
    expect(parseQaDetailSearch({ tab: 'cases' })).toEqual({});
    expect(parseQaDetailSearch({ tab: 'files' })).toEqual({});
    expect(parseQaDetailSearch({ tab: 'scenarios' })).toEqual({});
    expect(parseQaDetailSearch({})).toEqual({});
    expect(parseQaDetailSearch({ tab: 'unknown' })).toEqual({});
  });

  it('테스트 케이스 탭에서만 UUID 시트와 행을 남긴다', () => {
    expect(parseQaDetailSearch({ sheet: SHEET, row: ROW })).toEqual({
      sheet: SHEET,
      row: ROW,
    });
    expect(
      parseQaDetailSearch({ tab: 'bugs', sheet: SHEET, row: ROW }),
    ).toEqual({ tab: 'bugs' });
    expect(parseQaDetailSearch({ sheet: SHEET })).toEqual({});
    expect(parseQaDetailSearch({ sheet: 'nope', row: ROW })).toEqual({});
  });
});

describe('qaDetailTab', () => {
  it('없거나 모르는 값은 테스트 케이스다', () => {
    expect(qaDetailTab({ tab: 'bugs' })).toBe('bugs');
    expect(qaDetailTab({ tab: 'files' })).toBe('cases');
    expect(qaDetailTab({})).toBe('cases');
    expect(qaDetailTab({ tab: 'nope' })).toBe('cases');
  });
});

describe('qaDetailSearch', () => {
  it('탭을 바꾸면 패널 검색값을 빼고 패널을 열면 시트와 행을 넣는다', () => {
    expect(
      qaDetailSearch({ tab: 'bugs', panel: { sheet: SHEET, row: ROW } }),
    ).toEqual({ tab: 'bugs' });
    expect(
      qaDetailSearch({ tab: 'cases', panel: { sheet: SHEET, row: ROW } }),
    ).toEqual({ sheet: SHEET, row: ROW });
    expect(qaDetailPanel({ sheet: SHEET, row: ROW })).toEqual({
      sheet: SHEET,
      row: ROW,
    });
  });
});
