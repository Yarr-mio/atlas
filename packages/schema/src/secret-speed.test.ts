import { beforeAll, describe, expect, it } from 'vitest';
import { secretRanges } from './secret-text.ts';

/** 붙여넣은 글마다 편집 화면에서 도는 판정이라 어떤 글에도 멈추면 안 된다 */
const LONG_TEXT = 40_000;
/** 끝을 찾아 멀리 훑는 느림은 약해서 이만큼 길어야 배수로 드러난다. 오래 걸려 FAR_PIECES만 잰다 */
const FAR_TEXT = 300_000;
/** 기계의 빠르기와 상관없이 가리려고, 지금 코드에서 가장 오래 걸리는 글과 견준다. 느린 옛 코드는 12배를 넘었다 */
const MAX_RATIO = 4;
const BASE_RUNS = 5;
/** 모든 글이 똑같이 느려지면 배수로는 보이지 않는다. 느린 CI에서도 넉넉한 CPU 시간 */
const BASE_LIMIT_MS = 5_000;
/** 글이 4배 길어질 때 늘어도 되는 배수. 길이에 비례하면 4배, 제곱이면 16배다 */
const GROWTH = 4;
const MAX_GROWTH = 8;
/** 되짚는 길이 지수로 늘면 짧은 글에서도 멈춘다 */
const SHORT_TEXT = 300;
const SHORT_LIMIT_MS = 1_000;
/** 다른 테스트에 CPU를 빼앗겨 기다리는 시간까지 넉넉히 둔다. 판정은 CPU 시간으로 한다 */
const WAIT_MS = 60_000;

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
  // 값의 모양과 상관없이 보는 이름
  'PASSWORD=a ',
  'PASSWORD: a b ',
  'TOKEN=a.',
  'TOKEN=a?.',
  'SECRET=((((',
  'aB',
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

/** 시작만 되풀이되고 끝이 없는 글. 시작마다 끝을 찾아 글 끝까지 훑으면 느려진다 */
const FAR_PIECES: readonly string[] = [
  HEAD,
  '-----BEGIN ',
  `-----END ${KEY}`,
  'DEK-Info: ',
  '://',
  '://a:',
  'eyJaaaaaaaa.',
  'KEY=',
  'KEY: a,b',
  'API_TOKEN="',
  '**TOKEN:** ',
  '](',
];

/** CPU 시간(ms). 함께 도는 다른 테스트의 부하는 세지 않는다 */
function timeOf(text: string): number {
  const startedAt = process.threadCpuUsage();
  secretRanges(text);
  const { user, system } = process.threadCpuUsage(startedAt);
  return (user + system) / 1_000;
}

const fill = (piece: string, length: number): string =>
  piece.repeat(Math.ceil(length / piece.length));

/** 표의 칸이 이어지는 값. 칸마다 나눠 보느라 같은 길이의 글 가운데 가장 오래 걸린다 */
const baseText = (length: number): string => `KEY=${fill('|', length)}!`;

/** 여러 번 잰 값의 가운데. 첫 실행의 느림과 한 번 튄 값을 뺀다 */
function baseTime(length: number): number {
  const text = baseText(length);
  const times = Array.from({ length: BASE_RUNS }, () => timeOf(text));
  return times.toSorted((a, b) => a - b)[Math.floor(BASE_RUNS / 2)] ?? 0;
}

describe('비밀 값 판정의 속도', { timeout: WAIT_MS }, () => {
  let base = 0;
  let farBase = 0;
  beforeAll(() => {
    base = baseTime(LONG_TEXT);
    farBase = baseTime(FAR_TEXT);
  }, WAIT_MS);

  it('견주는 글도 길이에 비례해 걸린다', () => {
    expect(base).toBeLessThan(BASE_LIMIT_MS);
    expect(base / baseTime(LONG_TEXT / GROWTH)).toBeLessThan(MAX_GROWTH);
  });

  it.each(PIECES)('긴 글: %j', (piece) => {
    for (const head of [
      '',
      HEAD,
      `${HEAD}\n${RUN}\n`,
      '://a:',
      `KEY=${RUN}`,
      `KEY: ${RUN}`,
      'a_KEY: ',
      'PASSWORD=',
      'TOKEN: a',
    ]) {
      const spent = timeOf(`${head}${fill(piece, LONG_TEXT)}!`);
      expect(spent / base, JSON.stringify(head)).toBeLessThan(MAX_RATIO);
    }
  });

  it.each(FAR_PIECES)('끝이 없는 아주 긴 글: %j', (piece) => {
    for (const head of ['', `${HEAD}\n${RUN}\n`]) {
      const spent = timeOf(`${head}${fill(piece, FAR_TEXT)}!`);
      expect(spent / farBase, JSON.stringify(head)).toBeLessThan(MAX_RATIO);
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
