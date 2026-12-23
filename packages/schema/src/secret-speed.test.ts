import { describe, expect, it } from 'vitest';
import { maskSecrets } from './secret-text.ts';
import { looksLikeSecret } from './secret-value.ts';

/** 저장할 때마다 API 프로세스 안에서 도는 판정이라 어떤 글에도 멈추면 안 된다 */
const LONG_TEXT = 600_000;
const LONG_LIMIT_MS = 1_000;
/** 되짚는 길이 지수로 늘면 짧은 글에서도 멈춘다 */
const SHORT_TEXT = 300;
const SHORT_LIMIT_MS = 50;

const KEY = 'PRIVATE KEY-----';
const HEAD = `-----BEGIN ${KEY}`;
const RUN = ['MIIEpAIBAAKC', 'AQEA1234567890'].join('');

/** 판정 규칙마다 되풀이될 수 있는 조각 */
const PIECES: readonly string[] = [
  // 개인 키
  HEAD,
  `${HEAD}\n`,
  `${HEAD}${RUN}`,
  `-----END ${KEY}`,
  '-----BEGIN ',
  '-----',
  'PRIVATE KEY',
  'Proc-Type: 4,ENCRYPTED\n',
  'DEK-Info: ,,,,,,,,\n',
  'DEK-Info: ',
  'A-',
  RUN,
  `${RUN}\n`,
  `${RUN}+ `,
  `"${RUN}\\n" +\n`,
  'aB3dEf== ',
  '\\n',
  '\\',
  ' ',
  '\n',
  '+ ',
  '=',
  '<br>',
  '\u200B',
  // 키 · 토큰
  'sk-live-',
  'sk_live_a1',
  'ghp_',
  'github_pat_',
  'glpat-',
  'AKIA',
  'AIza-',
  'xoxb-',
  'eyJ',
  '-eyJaaaaaaaa',
  'eyJaaaaaaaa.',
  ' eyJaaaaaaaa.aaaaaaaa',
  'whsec_',
  '_',
  // 주소 안의 비밀번호
  '://',
  '://a:',
  '://a:b@',
  '://a:b@localhost',
  '://a:1?b',
  ':',
  '@',
  '@localhost',
  '{',
  '[]',
  '.',
  // 이름 붙은 난수
  'KEY=',
  'KEY = ',
  'API_TOKEN="',
  'KEY:',
  'a_KEY: ',
  '"apiKey": "',
  'TOKEN**  :  ',
  '://token:',
  'sha256:',
  'API_KEY: https://a',
  'API_KEY: a/2/',
  'KEY=,',
  'KEY: a,b',
  ',;.)}]>',
  '[({<*',
  '](',
  '|',
  ',a=',
  '**TOKEN:** ',
  'api key: Bearer ',
  '운영_',
  `KEY=${RUN}`,
  `KEY: ${RUN},`,
  // `-` · `_`로 이어진 난수
  '-',
  '-_',
  'a-',
  'a_B-1',
  'aB3dEf-',
  'aB3dEf_',
  'Seoul1-',
  `${'a-'.repeat(12)} `,
  'KEY=aB3dEf-',
  'KEY: aB3dEf_,',
  '/a',
  'a/',
  'aB3',
];

/** CPU 시간(ms). 함께 도는 다른 테스트의 부하는 세지 않는다 */
function timeOf(text: string): number {
  const startedAt = process.threadCpuUsage();
  maskSecrets(text);
  looksLikeSecret(text);
  const { user, system } = process.threadCpuUsage(startedAt);
  return (user + system) / 1_000;
}

const fill = (piece: string, length: number): string =>
  piece.repeat(Math.ceil(length / piece.length));

describe('비밀 값 판정의 속도', () => {
  timeOf(fill(HEAD, SHORT_TEXT));

  it.each(PIECES)('60만 자: %j', (piece) => {
    for (const head of [
      '',
      HEAD,
      `${HEAD}\n${RUN}\n`,
      '://a:',
      `KEY=${RUN}`,
      `KEY: ${RUN}`,
      'a_KEY: ',
    ]) {
      expect(timeOf(`${head}${fill(piece, LONG_TEXT)}!`)).toBeLessThan(
        LONG_LIMIT_MS,
      );
    }
  });

  it.each(PIECES)('짧은 글에 다른 조각과 섞어도: %j', (piece) => {
    for (const other of PIECES) {
      for (const head of ['', `${HEAD}\n`]) {
        const text = `${head}${fill(`${piece}${other}`, SHORT_TEXT)}`;
        expect(timeOf(text), JSON.stringify(text)).toBeLessThan(SHORT_LIMIT_MS);
      }
    }
  });
});
