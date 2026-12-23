import { applyErdImport, planErdImport, selectErd } from '@polaris/doc-model';
import { describe, expect, it } from 'vitest';
import { parseDbml } from '@/editors/erd/exchange/lib/parse-dbml';
import { parsePrisma } from '@/editors/erd/exchange/lib/parse-prisma';
import { SCHEMA_FILE_MAX_BYTES } from '@/editors/erd/exchange/lib/schema-file';
import { createErdModelSelector } from '@/editors/erd/lib/erd-model';
import { newErdDoc } from '@/editors/erd/testing/erd-seed';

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

/** line(0), line(1) …을 최대 크기의 share만큼 잇는다 */
function lines(line: (index: number) => string, share = 1): string {
  const parts: string[] = [];
  const max = SCHEMA_FILE_MAX_BYTES * share;
  for (let size = 0; size < max; size += parts.at(-1)!.length) {
    parts.push(line(parts.length));
  }
  return parts.join('');
}
const HALF = 0.5;
const intColumns = lines((i) => `c${i} Int\n`, HALF);

/** 줄 · 필드마다 전체를 훑으면 길이의 제곱으로 느려지는 파일 */
const REPEATED = {
  '자기를 가리키는 목록': `model A { id Int @id\n${lines((i) => `r${i} A[]\n`)}}`,
  '이름 붙은 1:N': `model A { id Int @id\n${lines((i) => `r${i} B[] @relation("n${i}")\n`, HALF)}}
model B { id Int @id\n${lines((i) => `r${i} A @relation("n${i}", fields: [id], references: [id])\n`, HALF)}}`,
  '이름 붙은 N:M과 많은 컬럼': `model A { id Int @id\n${intColumns}${lines((i) => `r${i} B[] @relation("n${i}")\n`, HALF / 2)}}
model B { id Int @id\n${lines((i) => `r${i} A[] @relation("n${i}")\n`, HALF / 2)}}`,
  '모델 밖의 주석 줄': lines(() => '/// x\n'),
  '모델 안의 주석 줄': `model A {\n${lines(() => '/// x\n')}id Int @id }`,
  '@@id 줄': `model A {\n${intColumns}${lines(() => '@@id([c0])\n', HALF)}}`,
  '@@unique 줄': `model A {\n${intColumns}${lines(() => '@@unique([zz])\n', HALF)}}`,
  'UNIQUE 컬럼과 관계': `model A { id Int @id }
model B {\n${lines((i) => `c${i} Int @unique\n`, HALF)}${lines((i) => `r${i} A @relation(fields: [zz], references: [id])\n`, HALF)}}`,
  'indexes 줄': `Table a {\n${lines((i) => `c${i} int\n`, HALF)}indexes {\n${lines((i) => `zz${i}\n`, HALF)}}}`,
  '짧은 indexes 줄': `Table a {\nx int\nindexes {\n${lines(() => 'x\n')}}}`,
  '컬럼 전부를 묶은 PK': `Table a {\n${lines((i) => `c${i} int\n`, HALF)}indexes { (${lines((i) => `c${i},`, HALF)}) [pk] }}`,
  '컬럼 전부를 묶은 관계': `Table a { x int }\nRef: a.(${lines(() => 'x,', HALF)}) > a.(${lines(() => 'x,', HALF)})`,
};

/** 1MB에 들어가는 만큼. 컬럼마다 관계선 전부를 훑으면 제한을 넘는다 */
const TABLES = 15_000;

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

  it.each(Object.entries(REPEATED))(
    '%s로 가득 찬 파일도 길이에 비례해 끝난다',
    (_name, text) => {
      const parse = text.includes('Table a') ? parseDbml : parsePrisma;
      const spent = cpuMs(() => {
        parse(text);
      });
      expect(spent).toBeLessThan(LIMIT_MS);
    },
  );

  it('테이블이 많은 파일을 읽고 반영해 화면 모델을 만든다', () => {
    const table = (index: number) =>
      `Table t${index} {\n  id uuid [pk]\n  parent_id uuid [ref: > t0.id]\n}\n`;
    const text = Array.from({ length: TABLES }, (_, i) => table(i)).join('');
    const doc = newErdDoc();
    const spent = cpuMs(() => {
      const { source } = parseDbml(text);
      const plan = planErdImport(selectErd(doc), source);
      expect(plan.changes).toHaveLength(TABLES * 4);
      applyErdImport(doc, plan, new Map());
      expect(createErdModelSelector()(doc).cards.size).toBe(TABLES);
    });
    expect(spent).toBeLessThan(LIMIT_MS);
  });
});
