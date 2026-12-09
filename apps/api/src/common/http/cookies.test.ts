import { describe, expect, it } from 'vitest';
import { readCookie } from '@/common/http/cookies.ts';

describe('readCookie', () => {
  it('이름으로 값을 찾고 디코딩한다', () => {
    expect(
      readCookie('a=1; polaris_session=x%2By; b=2', 'polaris_session'),
    ).toBe('x+y');
  });

  it('없거나 헤더가 비면 null', () => {
    expect(readCookie('a=1', 'b')).toBeNull();
    expect(readCookie(undefined, 'b')).toBeNull();
  });

  it('깨진 인코딩은 null', () => {
    expect(readCookie('a=%E0%A4%A', 'a')).toBeNull();
  });
});
