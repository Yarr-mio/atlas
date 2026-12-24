import { describe, expect, it } from 'vitest';
import { MARK, markSecrets } from './secret-test-fixture.ts';
import { exampleSecretRanges, secretRanges } from './secret-text.ts';

/** 가짜 값. 비밀 검사 도구에 걸리지 않게 나눠 적는다 */
const STRIPE = ['sk', 'live', 'a1b2c3d4e5'].join('_');
const GITHUB = ['ghp', '16C7e42F292c6912E7710c838347Ae178B4a'].join('_');
const RANDOM = 'wJalrXUtnFEMI7K7MDENGbPxRfi';
/** 자리만 보여 주려고 적은 키 */
const STRIPE_PLACE = ['sk', 'live', 'x'.repeat(12)].join('_');
const PEM_LINE = ['MIIEpAIBAAKC', 'AQEA1234567890'].join('');
const UUID = '3b241101-e2bb-4255-8caf-4136c566a962';
const HASH = '9f86d081884c7d659a2feaa0c55ad0159f86d081';
const keyHead = (kind: string) => `-----BEGIN ${kind}-----`;
const keyBlock = (kind: string, body: string) =>
  [keyHead(kind), body, `-----END ${kind}-----`].join('\n');
const HEAD = keyHead('PRIVATE KEY');

describe('글에서 비밀 값으로 보이는 자리를 찾는다(AC-CM-07)', () => {
  it.each([
    [`결제 키는 ${STRIPE} 이다.`, `결제 키는 ${MARK} 이다.`],
    [`\`${GITHUB}\`를 넣는다`, `\`${MARK}\`를 넣는다`],
    [`앞\n${keyBlock('RSA PRIVATE KEY', PEM_LINE)}\n뒤`, `앞\n${MARK}\n뒤`],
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
    [`_${GITHUB}_ my_${STRIPE}`, `_${MARK} my_${MARK}`],
    [
      `${keyBlock('RSA PRIVATE KEY', `Proc-Type: 4,ENCRYPTED\nDEK-Info: AES-128-CBC,0A1B\n\n${PEM_LINE}\nab==`)} 끝`,
      `${MARK} 끝`,
    ],
    [
      `{"key": "${keyBlock('PRIVATE KEY', PEM_LINE).replaceAll('\n', '\\n')}\\n"}`,
      `{"key": "${MARK}\\n"}`,
    ],
    [
      keyBlock('PRIVATE KEY', `${PEM_LINE}XxXx\n${PEM_LINE}`)
        .split('\n')
        .map((line) => `"${line}\\n"`)
        .join(' +\n  '),
      `"${MARK}\\n"`,
    ],
    [
      'postgres://u:1234?hunter@db postgres://u:123#hunter42@db',
      `postgres://u:${MARK}@db postgres://u:${MARK}@db`,
    ],
    [
      'postgres://u:hunter42@localhost.evil.com postgres://u:hunter42@localhost-x',
      `postgres://u:${MARK}@localhost.evil.com postgres://u:${MARK}@localhost-x`,
    ],
  ])('%j', (text, marked) => {
    expect(markSecrets(text)).toBe(marked);
  });

  it('여러 개를 모두 찾고, 겹친 것은 하나로 센다', () => {
    const text = `API_TOKEN=${GITHUB} 그리고 ${STRIPE}`;
    expect(markSecrets(text)).toBe(`API_TOKEN=${MARK} 그리고 ${MARK}`);
    expect(secretRanges(text)).toHaveLength(2);
  });

  it.each([
    `커밋 ${HASH}를 배포한다`,
    `docker pull atlas@sha256:${HASH}${HASH.slice(0, 24)}`,
    `ghcr.io/polaris/atlas:1.2.0@sha256:${HASH}${HASH.slice(0, 24)}`,
    'https://www.notion.so/polaris/Deploy-9f86d081884c7d659a2feaa0c55ad015?pvs=4',
    'DATABASE_URL=postgresql://polaris:hunter42@localhost:5432/polaris',
    `문서 ${UUID}를 연다`,
    'postgresql://polaris:polaris@localhost:5432/polaris',
    '`postgres://u:pw1@localhost` (postgres://u:pw1@localhost)',
    'postgres://u:pw1@localhost?x=1 postgres://u:pw1@localhost로 연다',
    'postgres://u:pw1@localhost. postgres://u:pw1@127.0.0.1, 를 쓴다',
    'http://localhost:3000?email=a@b.com',
    'docker://registry:5000@sha256:9f86d081',
    'postgres://user:<비밀번호>@db.internal/atlas',
    'postgres://user:{password}@db postgres://user:[password]@db',
    'postgres://user:...@db postgres://user:your-password@db',
    'postgres://user:비밀번호@db.internal/atlas',
    'pk_test_mode_enabled rk-live-streaming-service',
    keyBlock('PRIVATE KEY', '이 두 줄 사이에 키를 넣는다. 팀원이 쓴 설명이다'),
    'postgres://user:${DB_PASSWORD}@db.internal/atlas',
    'git@github.com:polaris/atlas.git',
    'https://example.com/a:b/@polaris',
    'SECRET_KEY= 값을 콘솔에서 복사한다',
    'DB_SECRET=arn:aws:secretsmanager:ap-northeast-2:123456789012:secret:prod/db',
    'API_TOKEN=${{ secrets.API_TOKEN }}',
    `${STRIPE_PLACE} 자리에 키를 넣는다`,
    'ghp_your_token_goes_here_please',
    `\`${HEAD}\`로 시작하는 파일`,
  ])('평범한 글에서는 찾지 않는다: %s', (text) => {
    expect(markSecrets(text)).toBe(text);
  });

  it.each([
    [`API_KEY: ${RANDOM}`, `API_KEY: ${MARK}`],
    [`apiKey: "${RANDOM}",`, `apiKey: "${MARK}",`],
    [
      `  - API_KEY:   ${RANDOM}\n  - PORT: 3000`,
      `  - API_KEY:   ${MARK}\n  - PORT: 3000`,
    ],
    [`{"API_KEY":"${RANDOM}","a":1}`, `{"API_KEY":"${MARK}","a":1}`],
    [`**API_KEY**: \`${RANDOM}\``, `**API_KEY**: \`${MARK}\``],
    [`token: ${RANDOM} 이다`, `token: ${MARK} 이다`],
    [`client-secret : ${RANDOM}`, `client-secret : ${MARK}`],
    [`DB_PASSWORD: '${RANDOM}'`, `DB_PASSWORD: '${MARK}'`],
    [`API_TOKEN: ${GITHUB}`, `API_TOKEN: ${MARK}`],
    [`CACHE_KEY: ${HASH}`, `CACHE_KEY: ${MARK}`],
  ])('콜론으로 적은 비밀: %j', (text, marked) => {
    expect(markSecrets(text)).toBe(marked);
  });

  it.each([
    `key: ${HASH}`,
    `"key": "${HASH}"`,
    `- key: ${HASH}`,
    `-key: ${HASH}`,
    `commit: ${HASH}`,
    `IMAGE_KEY: atlas@sha256:${HASH}${HASH.slice(0, 24)}`,
    `IMAGE_KEY: sha256:${HASH}${HASH.slice(0, 24)}`,
    `API_KEY: ${UUID}`,
    'API_KEY: https://www.notion.so/polaris/Key-9f86d081884c7d659a2feaa0c55ad015',
    `postgres://token:${RANDOM}@localhost:5432/atlas`,
    'API_KEY: ${API_KEY}',
    'API_TOKEN: ${{ secrets.PRODUCTION_API_TOKEN_2026 }}',
    'DB_PASSWORD: <비밀번호>',
    'DB_SECRET: arn:aws:secretsmanager:ap-northeast-2:123456789012:secret:prod/db',
    'TOKEN: 관리자에게 받는다',
    'API_KEY: 콘솔 > 설정 > 키 관리에서 복사한다',
    'API_KEY: string',
    'apiKey: readKey()',
  ])('콜론 뒤가 비밀이 아니면 찾지 않는다: %s', (text) => {
    expect(markSecrets(text)).toBe(text);
  });

  it('주소의 사용자 이름이 token이어도 비밀번호만 찾는다', () => {
    expect(markSecrets(`https://token:${RANDOM}@git.example.com/a`)).toBe(
      `https://token:${MARK}@git.example.com/a`,
    );
  });

  it.each([
    ['API_KEY', RANDOM, true],
    ['PUBLIC_KEY', RANDOM, false],
    ['DB_PASSWORD', 'hunter42', true],
    ['MAX_TOKEN', '4096', false],
    ['JWT_SECRET', 'openssl rand -hex 32', false],
    ['DB_PASSWORD', '/atlas/prod/db-password', false],
    ['DATABASE_URL', 'postgres://atlas:hunter42@db.internal/atlas', true],
    ['DATABASE_URL', 'postgres://atlas:hunter42@localhost/atlas', false],
    ['STRIPE', STRIPE, true],
    ['COMMIT', HASH, false],
  ])(
    '예시 칸은 변수 이름 뒤의 값으로 본다: %s=%s → %s',
    (name, example, found) => {
      expect(exampleSecretRanges(name, example).length > 0).toBe(found);
    },
  );

  it('예시 칸에서 찾은 자리는 예시 글의 자리다', () => {
    expect(exampleSecretRanges('DB_PASSWORD', 'hunter42')).toEqual([
      { index: 0, length: 'hunter42'.length },
    ]);
  });
});
