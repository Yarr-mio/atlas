import { planErdImport } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import { parseDbml } from '@/editors/erd/exchange/lib/parse-dbml';
import { parsePrisma } from '@/editors/erd/exchange/lib/parse-prisma';
import { SCHEMA_FILE_MAX_BYTES } from '@/editors/erd/exchange/lib/schema-file';

/** 길이의 제곱으로 느려지면 1분을 넘는다. 느린 CI에서도 넉넉한 CPU 시간 */
const LIMIT_MS = 5000;
/** 다른 테스트에 CPU를 빼앗겨 기다리는 시간까지 넉넉히 둔다. 판정은 LIMIT_MS로 한다 */
const WAIT_MS = 60_000;
const MICROS_PER_MS = 1000;

/** work가 쓴 CPU 시간(ms). 벽시계로 재면 함께 도는 테스트의 부하까지 센다 */
function cpuMs(work: () => void): number {
  const before = process.threadCpuUsage();
  work();
  const { user, system } = process.threadCpuUsage(before);
  return (user + system) / MICROS_PER_MS;
}

const fill = (part: string) =>
  part.repeat(Math.floor(SCHEMA_FILE_MAX_BYTES / part.length));

const HOSTILE = {
  '여는 중괄호': fill('{'),
  '닫는 중괄호 줄': fill('}\n'),
  '중첩 블록': fill('a { '),
  '여는 괄호': `Table a { x int ${fill('[(')}`,
  '닫지 않은 주석': fill('/* '),
  '닫지 않은 따옴표': fill("'\\"),
  '짝이 다른 괄호': `Table a { x int ${fill('[)')} }`,
  '닫지 않은 긴 글': `Table a { x int [note: '${fill('a')}`,
  '닫지 않은 긴 식': `Table a { x int [default: \`${fill('\\`')}`,
  '긴 이름': `Table ${fill('A')} { id int }`,
  '긴 숫자 배열': `Table a { x ${fill('int[3]')} }`,
  '점 이음': `Ref: ${fill('a.')} > b.c`,
  속성: `model A { x Int ${fill('@a(')} }`,
};

describe('큰 파일 · 깊은 중첩', { timeout: WAIT_MS }, () => {
  it.each(Object.entries(HOSTILE))(
    '%s로 가득 찬 파일도 멈추지 않는다',
    (_name, text) => {
      const spent = cpuMs(() => {
        expect(parseDbml(text).source.partial).toBe(true);
        parsePrisma(text);
      });
      expect(spent).toBeLessThan(LIMIT_MS);
    },
  );

  it('테이블이 많은 파일을 읽고 바뀔 것을 계산한다', () => {
    const table = (index: number) =>
      `Table t${index} {\n  id uuid [pk]\n  parent_id uuid [ref: > t0.id]\n}\n`;
    const text = Array.from({ length: 5000 }, (_, i) => table(i)).join('');
    const spent = cpuMs(() => {
      const { source } = parseDbml(text);
      const plan = planErdImport({ tables: [], relations: [] }, source);
      expect(plan.changes).toHaveLength(5000 * 4);
    });
    expect(spent).toBeLessThan(LIMIT_MS);
  });
});
