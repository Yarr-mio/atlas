import { describe, expect, it } from 'vitest';
import {
  isSignedWebhook,
  signWebhook,
} from '@/modules/github/webhook-signature.ts';

/** GitHub 문서가 준 시험 값 */
const SECRET = "It's a Secret to Everybody";
const BODY = Buffer.from('Hello, World!');
const SIGNATURE =
  'sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17';

describe('웹훅 서명', () => {
  it('GitHub 문서의 시험 값과 같은 서명을 만든다', () => {
    expect(signWebhook(SECRET, BODY)).toBe(SIGNATURE);
  });

  it('맞는 서명만 통과시킨다', () => {
    expect(isSignedWebhook(SECRET, BODY, SIGNATURE)).toBe(true);
  });

  it('본문이 한 바이트라도 다르거나 비밀값이 다르면 거부한다', () => {
    expect(
      isSignedWebhook(SECRET, Buffer.from('Hello, World?'), SIGNATURE),
    ).toBe(false);
    expect(isSignedWebhook('다른 비밀', BODY, SIGNATURE)).toBe(false);
  });

  it('서명이 없거나 길이 · 접두사가 다르면 던지지 않고 거부한다', () => {
    expect(isSignedWebhook(SECRET, BODY, null)).toBe(false);
    expect(isSignedWebhook(SECRET, BODY, '')).toBe(false);
    expect(isSignedWebhook(SECRET, BODY, 'sha256=')).toBe(false);
    expect(
      isSignedWebhook(SECRET, BODY, SIGNATURE.replace('sha256', 'sha1')),
    ).toBe(false);
  });
});
