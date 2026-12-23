import { planErdImport } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import { parseDbml } from '@/editors/erd/exchange/lib/parse-dbml';
import { parsePrisma } from '@/editors/erd/exchange/lib/parse-prisma';
import { SCHEMA_FILE_MAX_BYTES } from '@/editors/erd/exchange/lib/schema-file';

/** 길이의 제곱으로 느려지면 몇 분이 걸린다. 느린 CI에서도 넉넉한 시간 */
const LIMIT_MS = 5000;

const fill = (part: string) =>
  part.repeat(Math.floor(SCHEMA_FILE_MAX_BYTES / part.length));

const HOSTILE = {
  '여는 중괄호': fill('{'),
  '닫는 중괄호 줄': fill('}\n'),
  '중첩 블록': fill('a { '),
  '여는 괄호': `Table a { x int ${fill('[(')}`,
  '닫지 않은 주석': fill('/* '),
  '닫지 않은 따옴표': fill("'\\"),
  '긴 이름': `Table ${fill('A')} { id int }`,
  '긴 숫자 배열': `Table a { x ${fill('int[3]')} }`,
  '점 이음': `Ref: ${fill('a.')} > b.c`,
  속성: `model A { x Int ${fill('@a(')} }`,
};

describe('큰 파일 · 깊은 중첩', () => {
  it.each(Object.entries(HOSTILE))(
    '%s로 가득 찬 파일도 멈추지 않는다',
    (_name, text) => {
      const start = performance.now();
      expect(parseDbml(text).source.partial).toBe(true);
      parsePrisma(text);
      expect(performance.now() - start).toBeLessThan(LIMIT_MS);
    },
  );

  it('테이블이 많은 파일을 읽고 바뀔 것을 계산한다', () => {
    const table = (index: number) =>
      `Table t${index} {\n  id uuid [pk]\n  parent_id uuid [ref: > t0.id]\n}\n`;
    const text = Array.from({ length: 5000 }, (_, i) => table(i)).join('');
    const start = performance.now();
    const { source } = parseDbml(text);
    const plan = planErdImport({ tables: [], relations: [] }, source);
    expect(performance.now() - start).toBeLessThan(LIMIT_MS);
    expect(plan.changes).toHaveLength(5000 * 4);
  });
});
