import { describe, expect, it } from 'vitest';
import {
  hasSecret,
  maskSecrets,
  SECRET_REMOVED_MARK as MARK,
  secretRanges,
} from './secret-text.ts';

/** 가짜 값. 비밀 검사 도구에 걸리지 않게 나눠 적는다 */
const STRIPE = ['sk', 'live', 'a1b2c3d4e5'].join('_');
const GITHUB = ['ghp', '16C7e42F292c6912E7710c838347Ae178B4a'].join('_');
const RANDOM = 'wJalrXUtnFEMI7K7MDENGbPxRfi';
const HASH = '9f86d081884c7d659a2feaa0c55ad0159f86d081';
const keyBlock = (kind: string, body: string) =>
  [`-----BEGIN ${kind}-----`, body, `-----END ${kind}-----`].join('\n');

describe('글에서 비밀 부분만 지운다(AC-CM-07)', () => {
  it.each([
    [`결제 키는 ${STRIPE} 이다.`, `결제 키는 ${MARK} 이다.`],
    [`\`${GITHUB}\`를 넣는다`, `\`${MARK}\`를 넣는다`],
    [
      `앞\n${keyBlock('RSA PRIVATE KEY', 'MIIEpAIBAAKCAQEA1234567890')}\n뒤`,
      `앞\n${MARK}\n뒤`,
    ],
    [
      'psql postgres://atlas:hunter42@db.internal:5432/atlas',
      `psql postgres://atlas:${MARK}@db.internal:5432/atlas`,
    ],
    [
      'redis://:p@ss@cache.internal:6379',
      `redis://:${MARK}@cache.internal:6379`,
    ],
    [
      `export AWS_SECRET_ACCESS_KEY="${RANDOM}" && deploy`,
      `export AWS_SECRET_ACCESS_KEY="${MARK}" && deploy`,
    ],
    [`client_secret = ${RANDOM}`, `client_secret = ${MARK}`],
  ])('%j', (text, masked) => {
    expect(maskSecrets(text)).toBe(masked);
    expect(hasSecret(masked)).toBe(false);
  });

  it('여러 개를 모두 지우고, 겹친 것은 한 번만 바꾼다', () => {
    const text = `API_TOKEN=${GITHUB} 그리고 ${STRIPE}`;
    expect(maskSecrets(text)).toBe(`API_TOKEN=${MARK} 그리고 ${MARK}`);
    expect(secretRanges(text)).toHaveLength(2);
  });

  it.each([
    `커밋 ${HASH}를 배포한다`,
    `docker pull atlas@sha256:${HASH}${HASH.slice(0, 24)}`,
    `ghcr.io/polaris/atlas:1.2.0@sha256:${HASH}${HASH.slice(0, 24)}`,
    'https://www.notion.so/polaris/Deploy-9f86d081884c7d659a2feaa0c55ad015?pvs=4',
    'DATABASE_URL=postgresql://polaris:hunter42@localhost:5432/polaris',
    '문서 3b241101-e2bb-4255-8caf-4136c566a962를 연다',
    'postgresql://polaris:polaris@localhost:5432/polaris',
    'postgres://user:<비밀번호>@db.internal/atlas',
    'postgres://user:${DB_PASSWORD}@db.internal/atlas',
    'git@github.com:polaris/atlas.git',
    'https://example.com/a:b/@polaris',
    'SECRET_KEY= 값을 콘솔에서 복사한다',
    'DB_SECRET=arn:aws:secretsmanager:ap-northeast-2:123456789012:secret:prod/db',
    'API_TOKEN=${{ secrets.API_TOKEN }}',
    'sk_live_xxxxxxxxxxxx 자리에 키를 넣는다',
    'ghp_your_token_goes_here_please',
    '`-----BEGIN PRIVATE KEY-----`로 시작하는 파일',
  ])('평범한 글은 그대로 둔다: %s', (text) => {
    expect(maskSecrets(text)).toBe(text);
  });

  it('아주 긴 글도 바로 끝난다', () => {
    const long = `${'aB3'.repeat(200_000)} ${'://'.repeat(50_000)}`;
    const startedAt = performance.now();
    expect(hasSecret(long)).toBe(false);
    expect(performance.now() - startedAt).toBeLessThan(1000);
  });
});
