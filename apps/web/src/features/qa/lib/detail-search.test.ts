import { describe, expect, it } from 'vitest';
import {
  parseQaDetailSearch,
  qaDetailTab,
} from '@/features/qa/lib/detail-search';

describe('parseQaDetailSearch', () => {
  it('아는 탭은 그대로 두고, 없거나 모르는 값은 cases다', () => {
    expect(parseQaDetailSearch({ tab: 'files' })).toEqual({ tab: 'files' });
    expect(parseQaDetailSearch({ tab: 'progress' })).toEqual({
      tab: 'progress',
    });
    expect(parseQaDetailSearch({ tab: 'cases' })).toEqual({});
    expect(parseQaDetailSearch({})).toEqual({});
    expect(parseQaDetailSearch({ tab: 'unknown' })).toEqual({});
  });
});

describe('qaDetailTab', () => {
  it('없거나 모르는 값은 테스트 케이스다', () => {
    expect(qaDetailTab({ tab: 'files' })).toBe('files');
    expect(qaDetailTab({})).toBe('cases');
    expect(qaDetailTab({ tab: 'nope' })).toBe('cases');
  });
});
