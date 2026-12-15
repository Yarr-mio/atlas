import { describe, expect, it } from 'vitest';
import { parseLoginSearch } from '@/features/auth/lib/login-search';

describe('parseLoginSearch', () => {
  it('notice=1(문자 · 숫자)이면 안내를 읽는다', () => {
    expect(parseLoginSearch({ notice: '1' })).toEqual({ notice: true });
    expect(parseLoginSearch({ notice: 1 })).toEqual({ notice: true });
  });

  it('그 외는 비어 있다', () => {
    expect(parseLoginSearch({ notice: 'x' })).toEqual({});
    expect(parseLoginSearch({})).toEqual({});
  });
});
