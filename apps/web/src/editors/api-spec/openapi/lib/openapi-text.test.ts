import { describe, expect, it } from 'vitest';
import {
  parseOpenApiText,
  yamlText,
} from '@/editors/api-spec/openapi/lib/openapi-text';

const read = (text: string, name = 'a.yaml') => parseOpenApiText(text, name);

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
    ['깨진 YAML', 'a: [', false],
    ['문서가 둘', 'a: 1\n---\nb: 2', false],
    ['맵을 키로 쓴 것', `${'? '.repeat(400)}a`, false],
    ['지나치게 겹친 것', '['.repeat(20_000), false],
    [
      '별칭 폭탄',
      [
        'a0: &a0 [x, x, x, x, x, x, x, x, x, x]',
        ...Array.from(
          { length: 9 },
          (_, n) => `a${n + 1}: &a${n + 1} [${`*a${n}, `.repeat(10)}]`,
        ),
      ].join('\n'),
      true,
    ],
    ['자기를 가리키는 합치기', 'a: &a\n  <<: *a\n  b: 1', true],
  ])('%s: 거부한다', async (_name, text, tooLarge) => {
    await expect(read(text)).rejects.toMatchObject({
      name: 'OpenApiTextError',
      tooLarge,
    });
  });

  it('`.json` 파일은 JSON으로만 읽는다', async () => {
    await expect(read('a: 1', 'a.JSON')).rejects.toMatchObject({
      tooLarge: false,
    });
  });
});
