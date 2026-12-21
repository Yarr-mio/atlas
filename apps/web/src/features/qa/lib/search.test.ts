import { describe, expect, it } from 'vitest';
import { parseQaListSearch } from '@/features/qa/lib/search';

describe('parseQaListSearch', () => {
  it('new=1 또는 true면 모달을 연다', () => {
    expect(parseQaListSearch({ new: '1' })).toEqual({ new: '1' });
    expect(parseQaListSearch({ new: 1 })).toEqual({ new: '1' });
    expect(parseQaListSearch({ new: true })).toEqual({ new: '1' });
  });

  it('다른 값은 뺀다', () => {
    expect(parseQaListSearch({})).toEqual({});
    expect(parseQaListSearch({ new: '0' })).toEqual({});
  });
});
