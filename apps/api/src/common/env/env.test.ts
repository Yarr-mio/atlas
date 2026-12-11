import { describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { INVITE_LINK_KEY_BYTES, parseEnv } from '@/common/env/env.ts';

const DATABASE_URL = 'postgresql://polaris:polaris@localhost:5432/polaris';
const INVITE_LINK_KEY = randomBytes(INVITE_LINK_KEY_BYTES).toString('base64');
const BASE = { DATABASE_URL, INVITE_LINK_KEY };

describe('parseEnv', () => {
  it('기본값을 채운다', () => {
    expect(parseEnv(BASE)).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      LOG_LEVEL: 'info',
      DATABASE_URL,
      APP_ORIGIN: 'http://localhost:5173',
      SIGNUP_ALLOWLIST: [],
      MAIL_TRANSPORT: 'mailpit',
      MAIL_FROM: 'no-reply@polaris.local',
      MAIL_FROM_NAME: 'Polaris Atlas',
      MAILPIT_URL: 'http://localhost:8025',
      INVITE_LINK_KEY,
    });
  });

  it('MAIL_TRANSPORT는 ses · mailpit만 받는다', () => {
    expect(parseEnv({ ...BASE, MAIL_TRANSPORT: 'ses' }).MAIL_TRANSPORT).toBe(
      'ses',
    );
    expect(() => parseEnv({ ...BASE, MAIL_TRANSPORT: 'smtp' })).toThrow(
      /MAIL_TRANSPORT/,
    );
  });

  it('운영에서 MAIL_TRANSPORT가 ses가 아니면 시작을 막는다', () => {
    expect(() => parseEnv({ ...BASE, NODE_ENV: 'production' })).toThrow(
      /MAIL_TRANSPORT/,
    );
    expect(() =>
      parseEnv({
        ...BASE,
        NODE_ENV: 'production',
        MAIL_TRANSPORT: 'mailpit',
      }),
    ).toThrow(/MAIL_TRANSPORT/);
    expect(
      parseEnv({ ...BASE, NODE_ENV: 'production', MAIL_TRANSPORT: 'ses' })
        .MAIL_TRANSPORT,
    ).toBe('ses');
  });

  it('SIGNUP_ALLOWLIST를 소문자 배열로 바꾼다', () => {
    expect(
      parseEnv({ ...BASE, SIGNUP_ALLOWLIST: ' A@x.com, ,b@y.com' })
        .SIGNUP_ALLOWLIST,
    ).toEqual(['a@x.com', 'b@y.com']);
  });

  it('PORT 문자열을 숫자로 바꾼다', () => {
    expect(parseEnv({ ...BASE, PORT: '4000' }).PORT).toBe(4000);
  });

  it('DATABASE_URL이 없거나 postgres 주소가 아니면 시작을 막는다', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
    expect(() => parseEnv({ DATABASE_URL: 'mysql://x' })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('INVITE_LINK_KEY가 없거나 32바이트 base64가 아니면 시작을 막는다', () => {
    expect(() => parseEnv({ DATABASE_URL })).toThrow(/INVITE_LINK_KEY/);
    expect(() =>
      parseEnv({ DATABASE_URL, INVITE_LINK_KEY: 'not base64!' }),
    ).toThrow(/INVITE_LINK_KEY/);
    expect(() =>
      parseEnv({
        DATABASE_URL,
        INVITE_LINK_KEY: randomBytes(16).toString('base64'),
      }),
    ).toThrow(/INVITE_LINK_KEY/);
  });
});
