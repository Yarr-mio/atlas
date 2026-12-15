import { describe, expect, it } from 'vitest';
import { newRandomToken, sha256Hex } from '@/common/crypto/token.ts';

// 리뷰(2026-12-17): 모은 토큰 · 해시 도우미의 테스트
describe('무작위 토큰 · 해시', () => {
  it('토큰은 매번 다르고 URL에 그대로 실을 수 있다', () => {
    const token = newRandomToken();
    expect(token).not.toBe(newRandomToken());
    expect(token).toMatch(/^[\w-]+$/);
  });

  it('sha256 hex는 글과 바이트에 같은 값을 낸다', () => {
    expect(sha256Hex('a')).toBe(sha256Hex(new TextEncoder().encode('a')));
    expect(sha256Hex('a')).toHaveLength(64);
  });
});
