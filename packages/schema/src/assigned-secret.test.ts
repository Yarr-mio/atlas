import { describe, expect, it } from 'vitest';
import { MARK, markSecrets } from './secret-test-fixture.ts';

/** 가짜 값. 비밀 검사 도구에 걸리지 않게 나눠 적는다 */
const SECRETS = {
  영숫자: ['wJalrXUtnFEMI', '7K7MDENGbPxRfi'].join(''),
  'base64 빗금': ['wJalrXUtnFEMI/', 'K7MDENG/bPxRfiCY', 'ab12=='].join(''),
  /** `-` · `_`로 나눈 조각이 모두 20자보다 짧다 */
  base64url: ['kP3vXz_9', 'QmT7aLw2', 'RbN-c5YhJd8', 'Ue_4sGf1ZoK'].join(''),
  '기호가 섞인 값': ['p4', 'wJalrXUtnFEMI7K7MDENG', 'x9'].join('!'),
};
const HASH = '9f86d081884c7d659a2feaa0c55ad0159f86d081';
const NOTION = `https://www.notion.so/polaris/Key-${HASH.slice(0, 32)}`;

/** 값이 들어갈 자리 */
const AT = '{값}';
const put = (shape: string, value: string) => shape.replaceAll(AT, () => value);

/** `=`과 `:`에 모두 있는 모양. `~`는 구분 기호 자리 */
const SHARED_SHAPES = [
  'API_KEY~{값}',
  'DB_PASSWORD~{값}\nPORT~3000',
  'API_KEY~"{값}"',
  "API_KEY~'{값}'",
  'API_KEY~`{값}`를 쓴다',
  'API_KEY~{값} # 운영 키',
  'API_KEY~{값}, PORT~3000',
  'API_KEY~{값},PORT~3000',
  'API_KEY~{값};PORT~3000',
  'API_KEY~{값}, 그리고 PORT',
  '(API_KEY~{값})',
  '(API_KEY~{값}).',
  'API_KEY~{값}.',
  'API_KEY~{값}는 운영 키',
  'API_KEY~{값}→다음',
  '{API_KEY~{값}}',
  '{b~1, API_KEY~{값}}',
  '[API_KEY~{값}]',
  '|API_KEY~{값}|설명|',
  '| API_KEY~{값} | 설명 |',
  '**API_KEY~{값}**',
  'API_KEY~**{값}**',
  'API_KEY~[{값}](https://a.com)',
  'API_KEY~<{값}>',
  'API_KEY~{값}<br>PORT~3000',
  'API_KEY~{값}\\nPORT~3000',
  'API_KEY~{값}|TOKEN~{값}|',
  'API_KEY~x|TOKEN~{값}|',
  'API_KEY~x\\nTOKEN~{값}',
  'API_KEY~{값},DB_TOKEN~{값}',
] as const;
const COLON_SHAPES = [
  'env:\n  - API_KEY: {값}\n  - PORT: 3000',
  'env:\n  API_KEY:   {값}   # 운영 키\n  PORT: 3000',
  '{"API_KEY": "{값}", "b": 1}',
  '{"API_KEY":"{값}","b":1}',
  '{\\"API_KEY\\": \\"{값}\\", \\"b\\": 1}',
  '**API_KEY**: {값}',
  '**API_KEY:** {값}',
  '- **TOKEN:** `{값}`',
  'token: Bearer {값}',
  'Secret access key: {값}',
  'API Key: {값}',
  '운영_KEY: {값}',
  'API_KEY：{값}',
] as const;
const EQUAL_SHAPES = [
  'https://a.com/?token={값}&page=1',
  '[열기](https://a.com/?token={값})',
  'export API_KEY={값} && deploy',
] as const;

const SHAPES: readonly string[] = [
  ...SHARED_SHAPES.flatMap((shape) => [
    shape.replaceAll('~', '='),
    shape.replaceAll('~', ': '),
  ]),
  ...COLON_SHAPES,
  ...EQUAL_SHAPES,
];

/** 비밀이 아닌 값. 어느 모양에 넣어도 찾지 않는다 */
const PLAIN_VALUES = [
  'string',
  'change-me',
  '${API_KEY}',
  '${{ secrets.PRODUCTION_API_TOKEN_2026 }}',
  '<비밀번호>',
  '관리자에게 받는다',
  'arn:aws:secretsmanager:ap-northeast-2:123456789012:secret:prod/db',
] as const;
/** 콜론 뒤에서만 비밀로 보지 않는 값. 등호 뒤에서는 전부터 긴 난수로 본다 */
const PLAIN_AFTER_COLON = [
  NOTION,
  `[발급](${NOTION})`,
  `<${NOTION}>`,
  `(${NOTION})`,
  `**${NOTION}**`,
  `콘솔(${NOTION})에서 복사한다`,
  `[Google 문서](https://docs.google.com/document/d/1${HASH}/edit#gid=0)`,
  `sha256:${HASH}${HASH.slice(0, 24)}`,
  `ghcr.io/atlas@sha256:${HASH}${HASH.slice(0, 24)}`,
  'uploads/2026/12/23/logo.png',
] as const;

describe('이름 뒤의 비밀은 값의 자리만 찾는다(AC-CM-07)', () => {
  describe.each(Object.entries(SECRETS))('%s', (_, secret) => {
    it.each(SHAPES)('%s', (shape) => {
      expect(markSecrets(put(shape, secret))).toBe(put(shape, MARK));
    });
  });

  it.each(SHAPES)('비밀이 아니면 찾지 않는다: %s', (shape) => {
    for (const value of PLAIN_VALUES) {
      expect(markSecrets(put(shape, value))).toBe(put(shape, value));
    }
  });

  it.each(PLAIN_AFTER_COLON)('콜론 뒤의 주소 · digest · 경로: %s', (value) => {
    for (const shape of [
      'API_KEY: {값}',
      '- **SECRET_KEY:** {값}',
      'S3_KEY: {값}, b',
    ]) {
      expect(markSecrets(put(shape, value))).toBe(put(shape, value));
    }
  });

  it.each([
    `key: ${HASH}`,
    `the key: ${HASH}`,
    `"key": "${HASH}"`,
    `commit=${HASH}, tag: ${HASH}`,
    `{commit: ${HASH},PORT: 3000}`,
  ])('이름이 비밀이 아니면 찾지 않는다: %s', (text) => {
    expect(markSecrets(text)).toBe(text);
  });

  it('비밀을 주소의 앞부분이나 다음 이름으로 보지 않는다', () => {
    const { 영숫자: secret } = SECRETS;
    expect(markSecrets(`TOKEN: ${secret}://a`)).toBe(`TOKEN: ${MARK}`);
    expect(markSecrets(`API_KEY=a,${secret}:1`)).toBe(`API_KEY=${MARK}`);
  });

  it('비밀 옆의 비밀이 아닌 이름은 넣지 않는다', () => {
    const { 영숫자: secret } = SECRETS;
    const text = `{API_KEY: ${secret},commit: ${HASH}}`;
    expect(markSecrets(text)).toBe(`{API_KEY: ${MARK},commit: ${HASH}}`);
  });

  describe('PASSWORD · SECRET · TOKEN은 값의 모양과 상관없이 찾는다', () => {
    it.each([
      ['DB_PASSWORD=hunter', `DB_PASSWORD=${MARK}`],
      ['DB_PASSWORD=hunter42 pnpm dev', `DB_PASSWORD=${MARK} pnpm dev`],
      ['export DB_PASSWORD=hunter pnpm', `export DB_PASSWORD=${MARK} pnpm`],
      ['DB_PASSWORD: hunter42로 들어간다', `DB_PASSWORD: ${MARK}로 들어간다`],
      ['password: "p@ss!w0rd"', `password: "${MARK}"`],
      ['clientSecret = "hunter"', `clientSecret = "${MARK}"`],
      ['JWT_SECRET=dev-only', `JWT_SECRET=${MARK}`],
      ['API_TOKEN=3b241101-e2bb-4255', `API_TOKEN=${MARK}`],
      ['(DB_PASSWORD=hunter42).', `(DB_PASSWORD=${MARK}).`],
      ['DB_PASSWORD=/hunter42', `DB_PASSWORD=${MARK}`],
      ['DB_PASSWORD=100%hunter', `DB_PASSWORD=${MARK}`],
      ['API_TOKEN=write42', `API_TOKEN=${MARK}`],
    ])('%s', (text, marked) => {
      expect(markSecrets(text)).toBe(marked);
    });

    it.each([
      'MAX_TOKEN=4096',
      'MAX_TOKEN: 4,096',
      'ACCESS_TOKEN: 15m',
      'DB_PASSWORD=<비밀번호>',
      'DB_PASSWORD=<password>',
      'DB_PASSWORD=${DB_PASSWORD}',
      'DB_PASSWORD=$DB_PASSWORD',
      'DB_PASSWORD=changeme',
      'DB_PASSWORD=********',
      'DB_PASSWORD=your-password',
      'DB_PASSWORD=',
      "DB_PASSWORD=''",
      'TOKEN: 관리자에게 받는다',
      'TOKEN: ask the admin',
      'TOKEN: JWT를 쓴다',
      'Token: JWT',
      'password: string;',
      '{ password: string, token: string }',
      'DB_PASSWORD: required',
      'const token = getToken();',
      'token = req.headers.token;',
      'secret: process.env.JWT_SECRET,',
      'if (token === expected) {',
      'token => token.trim()',
      'token := readToken()',
      'secret: https://docs.example.com/secrets',
      'tokens: 많이',
      'id-token: write',
      'token: read',
      'DB_PASSWORD: /atlas/prod/db-password',
      'DB_PASSWORD=/run/secrets/db_password',
      'DB_PASSWORD=ssm:/atlas/prod/db-password',
      'DB_PASSWORD: vault:secret/data/db#password',
      'DB_PASSWORD=%DB_PASSWORD%',
      'JWT_SECRET=$(openssl rand -hex 32)',
    ])('찾지 않는다: %s', (text) => {
      expect(markSecrets(text)).toBe(text);
    });
  });

  describe('KEY는 값이 난수처럼 보일 때만 찾는다', () => {
    const LETTERS = ['wJalrXUtnFEMI', 'KMDENGbPxRfiCY'].join('');

    it('글자로만 된 긴 난수도 찾는다', () => {
      expect(markSecrets(`API_KEY=${LETTERS}`)).toBe(`API_KEY=${MARK}`);
      expect(markSecrets(`API_KEY: ${LETTERS}`)).toBe(`API_KEY: ${MARK}`);
    });

    it.each([
      'API_KEY=dev-only',
      'CACHE_KEY=user',
      'API_KEY=ProductionServerApiKeyName',
      'apiKey: DocumentStoreServiceProvider',
      `PUBLIC_KEY=${SECRETS['영숫자']}`,
      `publicKey: ${SECRETS['영숫자']}`,
      `Public key: ${LETTERS}`,
    ])('찾지 않는다: %s', (text) => {
      expect(markSecrets(text)).toBe(text);
    });
  });
});
