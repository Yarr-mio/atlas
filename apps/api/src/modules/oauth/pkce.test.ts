import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  buildRedirectUrl,
  isSafeCimdUrl,
  isValidRedirectUri,
  matchesRedirectUri,
  verifyPkceS256,
} from '@/modules/oauth/pkce.ts';

const VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const CHALLENGE = createHash('sha256').update(VERIFIER).digest('base64url');

describe('verifyPkceS256', () => {
  it('일치하는 verifier와 challenge를 통과시킨다', () => {
    expect(verifyPkceS256(VERIFIER, CHALLENGE)).toBe(true);
  });

  it('틀린 verifier 또는 길이·문자셋 오류를 거부한다', () => {
    expect(verifyPkceS256(`${VERIFIER}x`, CHALLENGE)).toBe(false);
    expect(verifyPkceS256('short', CHALLENGE)).toBe(false);
    expect(verifyPkceS256('a'.repeat(129), CHALLENGE)).toBe(false);
    expect(verifyPkceS256(`${'a'.repeat(42)}!`, CHALLENGE)).toBe(false);
  });
});

describe('redirect_uri 검증', () => {
  it('HTTPS와 루프백 HTTP만 허용하고 fragment를 거부한다', () => {
    expect(isValidRedirectUri('https://app.example.com/callback')).toBe(true);
    expect(isValidRedirectUri('http://127.0.0.1:4321/cb')).toBe(true);
    expect(isValidRedirectUri('http://localhost:8080/cb')).toBe(true);
    expect(isValidRedirectUri('http://[::1]:3000/cb')).toBe(true);
    expect(isValidRedirectUri('http://evil.example.com/cb')).toBe(false);
    expect(isValidRedirectUri('https://app.example.com/cb#frag')).toBe(false);
    expect(isValidRedirectUri('javascript:alert(1)')).toBe(false);
  });

  it('정확 일치 및 RFC 8252 루프백 동적 포트를 허용한다', () => {
    expect(
      matchesRedirectUri(
        ['http://127.0.0.1/callback'],
        'http://127.0.0.1:54321/callback',
      ),
    ).toBe(true);
    expect(
      matchesRedirectUri(
        ['http://127.0.0.1/callback'],
        'http://127.0.0.1:54321/other',
      ),
    ).toBe(false);
    expect(
      matchesRedirectUri(
        ['https://app.example.com/callback'],
        'https://app.example.com:8443/callback',
      ),
    ).toBe(false);
  });
});

describe('isSafeCimdUrl', () => {
  it('공개 HTTPS 메타데이터 경로만 허용하고 사설·루프백 호스트를 차단한다', () => {
    expect(isSafeCimdUrl('https://client.example.com/oauth.json')).toBe(true);
    expect(isSafeCimdUrl('http://client.example.com/oauth.json')).toBe(false);
    expect(isSafeCimdUrl('https://client.example.com/')).toBe(false);
    expect(isSafeCimdUrl('https://localhost/oauth.json')).toBe(false);
    expect(isSafeCimdUrl('https://127.0.0.1/oauth.json')).toBe(false);
    expect(isSafeCimdUrl('https://10.0.0.5/oauth.json')).toBe(false);
    expect(isSafeCimdUrl('https://172.16.0.1/oauth.json')).toBe(false);
    expect(isSafeCimdUrl('https://192.168.1.1/oauth.json')).toBe(false);
    expect(isSafeCimdUrl('https://169.254.169.254/latest/meta-data')).toBe(
      false,
    );
    expect(isSafeCimdUrl('https://service.internal/meta.json')).toBe(false);
  });
});

describe('buildRedirectUrl', () => {
  it('null·undefined 파라미터는 빼고 쿼리를 붙인다', () => {
    expect(
      buildRedirectUrl('http://127.0.0.1:4321/cb', {
        code: 'oac_123',
        state: 'xyz',
        ignored: null,
      }),
    ).toBe('http://127.0.0.1:4321/cb?code=oac_123&state=xyz');
  });
});
