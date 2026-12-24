import { describe, expect, it } from 'vitest';
import {
  parseOpenApiText,
  yamlText,
} from '@/editors/api-spec/openapi/lib/openapi-text';

/** 2MB 아래의 파일. 막은 뒤에는 CPU 1초를 넘지 않고, 막기 전에는 상한을 넘거나 다른 결과가 나온다 */
const BIG_LINES = 80_000;
const BIG_TEXT = 1_000_000;
/** 느린 CI에서도 넉넉한 CPU 시간 */
const CPU_LIMIT_MS = 5000;
/** 다른 테스트에 CPU를 빼앗겨 기다리는 시간까지 넉넉히 둔다. 판정은 CPU_LIMIT_MS로 한다 */
const WAIT_MS = 60_000;
const MICROS_PER_MS = 1000;

/** 태그를 풀면 같은 글을 태그 없이 읽을 때의 6배쯤 걸리는 줄 수 */
const TAGGED_LINES = 50_000;
/** 기계의 빠르기와 상관없이 가리려고 태그 없는 글과 견준다 */
const MAX_RATIO = 3;

const lines = (line: (n: number) => string, count = BIG_LINES) =>
  Array.from({ length: count }, (_, n) => line(n)).join('\n');

const read = (text: string, name = 'a.yaml') => parseOpenApiText(text, name);

/** work가 쓴 CPU 시간(ms) */
async function cpuMs(work: () => Promise<unknown>): Promise<number> {
  const before = process.threadCpuUsage();
  await work();
  const { user, system } = process.threadCpuUsage(before);
  return (user + system) / MICROS_PER_MS;
}

describe('OpenAPI 파일의 글 읽기', () => {
  it('JSON과 YAML을 읽는다. 이름이 YAML이어도 속이 JSON이면 읽는다', async () => {
    const value = { openapi: '3.1.0', paths: {} };
    expect(await read(JSON.stringify(value), 'a.json')).toEqual(value);
    expect(await read(JSON.stringify(value))).toEqual(value);
    expect(await read('openapi: 3.1.0\npaths: {}')).toEqual(value);
  });

  it('몇 개의 별칭과 합치기(<<)는 푼다', async () => {
    expect(await read('a: &a { x: 1 }\nb: *a\nc: { <<: *a, y: 2 }')).toEqual({
      a: { x: 1 },
      b: { x: 1 },
      c: { x: 1, y: 2 },
    });
  });

  it('`!!omap` 같은 태그는 풀지 않고 없는 것처럼 읽는다', async () => {
    expect(await read('a: !!omap\n  - x: 1\nb: !!binary aGk=')).toEqual({
      a: [{ x: 1 }],
      b: 'aGk=',
    });
    expect(
      await read(
        '%YAML 1.1\n---\na: !!omap\n  - x: 1\nb: &b { y: no }\nc: { <<: *b }',
      ),
    ).toEqual({ a: [{ x: 1 }], b: { y: 'no' }, c: { y: 'no' } });
  });

  it.each([
    ['틀린 글자가 많음', `a: ${'} '.repeat(BIG_TEXT)}`, 'unreadable'],
    ['빈 칸 오류가 많음', `a: [${','.repeat(BIG_TEXT)}`, 'unreadable'],
    [
      '큰 맵을 거듭 합침',
      `b: &b\n${lines((n) => ` k${n}: 1`)}\n${Array.from({ length: 99 }, (_, n) => `c${n}: { <<: *b }`).join('\n')}`,
      'too_large',
    ],
  ])(
    '%s: 오래 멈추지 않는다',
    { timeout: WAIT_MS },
    async (_name, text, problem) => {
      const spent = await cpuMs(() =>
        expect(read(text)).rejects.toMatchObject({ problem }),
      );
      expect(spent).toBeLessThan(CPU_LIMIT_MS);
    },
  );

  it.each([
    ['머리글 없음', ''],
    ['`%YAML 1.1`', '%YAML 1.1\n---\n'],
  ])(
    '!!omap 항목이 많아도 태그 없는 글만큼 빨리 읽는다: %s',
    { timeout: WAIT_MS },
    async (_name, head) => {
      const items = lines((n) => ` - k${n}: 1`, TAGGED_LINES);
      await read('a: 1');
      const plain = await cpuMs(() => read(`${head}a:\n${items}`));
      const tagged = await cpuMs(() => read(`${head}a: !!omap\n${items}`));
      expect(tagged / plain).toBeLessThan(MAX_RATIO);
    },
  );

  it('내보낸 YAML을 그대로 다시 읽는다. 날짜 · 숫자 · 예약어처럼 보이는 글도 글로 남는다', async () => {
    const shared = { type: 'string' };
    const value = {
      version: '2026-12-23',
      on: 'yes',
      code: '0123',
      empty: '',
      note: '줄 하나\n# 줄 둘: "값"',
      a: shared,
      b: shared,
    };
    const text = await yamlText(value);
    expect(text).not.toMatch(/[&*]a\d/);
    expect(await read(text)).toEqual(value);
  });

  it.each([
    ['깨진 YAML', 'a: [', 'unreadable'],
    ['문서가 둘', 'a: 1\n---\nb: 2', 'unreadable'],
    ['맵을 키로 쓴 것', `${'? '.repeat(400)}a`, 'unreadable'],
    ['지나치게 겹친 것', '['.repeat(20_000), 'unreadable'],
    [
      '별칭 폭탄',
      [
        'a0: &a0 [x, x, x, x, x, x, x, x, x, x]',
        ...Array.from(
          { length: 9 },
          (_, n) => `a${n + 1}: &a${n + 1} [${`*a${n}, `.repeat(10)}]`,
        ),
      ].join('\n'),
      'too_large',
    ],
    ['자기를 가리키는 합치기', 'a: &a\n  <<: *a\n  b: 1', 'too_large'],
    ['겹친 키', 'a: 1\n"a": 2', 'duplicate_key'],
  ])('%s: 거부한다', async (_name, text, problem) => {
    await expect(read(text)).rejects.toMatchObject({
      name: 'OpenApiTextError',
      problem,
    });
  });

  it('`.json` 파일은 JSON으로만 읽는다', async () => {
    await expect(read('a: 1', 'a.JSON')).rejects.toMatchObject({
      problem: 'unreadable',
    });
  });
});
