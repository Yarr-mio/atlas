import { describe, expect, it } from 'vitest';
import { generateKeyPairSync, type KeyObject, randomBytes } from 'node:crypto';
import { INVITE_LINK_KEY_BYTES, parseEnv } from '@/common/env/env.ts';

const DATABASE_URL = 'postgresql://polaris:polaris@localhost:5432/polaris';
const INVITE_LINK_KEY = randomBytes(INVITE_LINK_KEY_BYTES).toString('base64');
const S3_BUCKET = 'polaris-assets';
const BASE = { DATABASE_URL, INVITE_LINK_KEY, S3_BUCKET };

describe('parseEnv', () => {
  it('기본값을 채운다', () => {
    expect(parseEnv(BASE)).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      LOG_LEVEL: 'info',
      DATABASE_URL,
      APP_ORIGIN: 'http://localhost:5173',
      SIGNUP_ALLOWLIST: [],
      PUBLIC_SIGNUP: false,
      MAIL_TRANSPORT: 'mailpit',
      MAIL_FROM: 'no-reply@polaris.local',
      MAIL_FROM_NAME: 'Polaris Atlas',
      MAILPIT_URL: 'http://localhost:8025',
      INVITE_LINK_KEY,
      S3_BUCKET,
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
      parseEnv({
        ...BASE,
        NODE_ENV: 'production',
        MAIL_TRANSPORT: 'ses',
        TRUST_PROXY_HOPS: '1',
      }).MAIL_TRANSPORT,
    ).toBe('ses');
  });

  it('TRUST_PROXY_HOPS는 0 이상의 작은 정수만 받는다', () => {
    expect(parseEnv({ ...BASE, TRUST_PROXY_HOPS: '1' }).TRUST_PROXY_HOPS).toBe(
      1,
    );
    expect(parseEnv({ ...BASE, TRUST_PROXY_HOPS: '0' }).TRUST_PROXY_HOPS).toBe(
      0,
    );
    expect(
      parseEnv({ ...BASE, TRUST_PROXY_HOPS: '' }).TRUST_PROXY_HOPS,
    ).toBeUndefined();
    for (const wrong of ['true', '-1', '1.5', '99', ' ']) {
      expect(() => parseEnv({ ...BASE, TRUST_PROXY_HOPS: wrong })).toThrow(
        /TRUST_PROXY_HOPS/,
      );
    }
  });

  it('운영에서 TRUST_PROXY_HOPS를 적지 않으면 시작을 막는다', () => {
    const production = {
      ...BASE,
      NODE_ENV: 'production',
      MAIL_TRANSPORT: 'ses',
    };
    expect(() => parseEnv(production)).toThrow(/TRUST_PROXY_HOPS/);
    expect(
      parseEnv({ ...production, TRUST_PROXY_HOPS: '0' }).TRUST_PROXY_HOPS,
    ).toBe(0);
  });

  it('SIGNUP_ALLOWLIST를 소문자 배열로 바꾼다', () => {
    expect(
      parseEnv({ ...BASE, SIGNUP_ALLOWLIST: ' A@x.com, ,b@y.com' })
        .SIGNUP_ALLOWLIST,
    ).toEqual(['a@x.com', 'b@y.com']);
  });

  it('PUBLIC_SIGNUP은 true · false만 받는다', () => {
    expect(parseEnv({ ...BASE, PUBLIC_SIGNUP: 'true' }).PUBLIC_SIGNUP).toBe(
      true,
    );
    expect(parseEnv({ ...BASE, PUBLIC_SIGNUP: 'false' }).PUBLIC_SIGNUP).toBe(
      false,
    );
    for (const wrong of ['', '1', 'yes', 'on', 'TRUE', ' true']) {
      expect(() => parseEnv({ ...BASE, PUBLIC_SIGNUP: wrong })).toThrow(
        /PUBLIC_SIGNUP/,
      );
    }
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
    expect(() => parseEnv({ DATABASE_URL, S3_BUCKET })).toThrow(
      /INVITE_LINK_KEY/,
    );
    expect(() =>
      parseEnv({ DATABASE_URL, S3_BUCKET, INVITE_LINK_KEY: 'not base64!' }),
    ).toThrow(/INVITE_LINK_KEY/);
    expect(() =>
      parseEnv({
        DATABASE_URL,
        S3_BUCKET,
        INVITE_LINK_KEY: randomBytes(16).toString('base64'),
      }),
    ).toThrow(/INVITE_LINK_KEY/);
  });

  it('S3_BUCKET이 없으면 시작을 막는다', () => {
    expect(() => parseEnv({ DATABASE_URL, INVITE_LINK_KEY })).toThrow(
      /S3_BUCKET/,
    );
  });

  it('S3_ENDPOINT는 비우거나 주소여야 한다', () => {
    expect(parseEnv({ ...BASE, S3_ENDPOINT: '' }).S3_ENDPOINT).toBeUndefined();
    expect(() => parseEnv({ ...BASE, S3_ENDPOINT: 'minio' })).toThrow(
      /S3_ENDPOINT/,
    );
  });

  it('S3 키는 둘 다 채우거나 둘 다 비운다', () => {
    expect(() => parseEnv({ ...BASE, S3_ACCESS_KEY_ID: 'id' })).toThrow(
      /S3_SECRET_ACCESS_KEY/,
    );
    expect(
      parseEnv({ ...BASE, S3_ACCESS_KEY_ID: 'id', S3_SECRET_ACCESS_KEY: 's' })
        .S3_ACCESS_KEY_ID,
    ).toBe('id');
  });

  describe('GITHUB_APP_*', () => {
    const pem = ({ privateKey }: { privateKey: KeyObject }) =>
      privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    const rsa = pem(generateKeyPairSync('rsa', { modulusLength: 2048 }));
    const ed25519 = pem(generateKeyPairSync('ed25519'));
    const base64 = (text: string) => Buffer.from(text).toString('base64');
    const APP = {
      GITHUB_APP_ID: '1',
      GITHUB_APP_SLUG: 'atlas-test',
      GITHUB_APP_PRIVATE_KEY: base64(rsa),
      GITHUB_APP_WEBHOOK_SECRET: 'secret',
      GITHUB_APP_CLIENT_ID: 'client',
      GITHUB_APP_CLIENT_SECRET: 'client-secret',
    };

    it('모두 채우거나 모두 비우면 시작한다', () => {
      expect(parseEnv({ ...BASE, ...APP }).GITHUB_APP_SLUG).toBe('atlas-test');
      const empty = Object.fromEntries(Object.keys(APP).map((k) => [k, '']));
      expect(parseEnv({ ...BASE, ...empty }).GITHUB_APP_ID).toBeUndefined();
    });

    it.each(Object.keys(APP))('%s 하나만 비어도 시작을 막는다', (key) => {
      expect(() => parseEnv({ ...BASE, ...APP, [key]: '' })).toThrow(
        new RegExp(key),
      );
    });

    it('비공개 키가 base64로 적은 RSA PEM이 아니면 시작을 막는다', () => {
      const withKey = (key: string) => () =>
        parseEnv({ ...BASE, ...APP, GITHUB_APP_PRIVATE_KEY: key });
      expect(withKey('not-a-key')).toThrow(/GITHUB_APP_PRIVATE_KEY/);
      expect(withKey(base64(ed25519))).toThrow(/GITHUB_APP_PRIVATE_KEY/);
    });
  });
});
