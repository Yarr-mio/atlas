import { applyErdImport, planErdImport, selectErd } from '@polaris/doc-model';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { parseDbml } from '@/editors/erd/exchange/lib/parse-dbml';
import { parsePrisma } from '@/editors/erd/exchange/lib/parse-prisma';
import { SCHEMA_FILE_MAX_BYTES } from '@/editors/erd/exchange/lib/schema-file';
import { createErdModelSelector } from '@/editors/erd/lib/erd-model';
import { newErdDoc } from '@/editors/erd/testing/erd-seed';

/** 견주는 파일 자체의 상한. 모든 파일이 똑같이 느려지면 배수로는 보이지 않는다. 느린 CI에서도 넉넉한 CPU 시간 */
const BASE_LIMIT_MS = 5_000;
const BASE_RUNS = 3;
/** 파일이 8배 커질 때 늘어도 되는 배수. 길이에 비례하면 8배, 제곱이면 64배다 */
const GROWTH = 8;
const MAX_GROWTH = 16;
/** 다른 테스트에 CPU를 빼앗겨 기다리는 시간까지 넉넉히 둔다. 판정은 CPU 시간으로 한다 */
const WAIT_MS = 60_000;
const MICROS_PER_MS = 1000;
/** 기계의 빠르기와 상관없이 가리려고 다른 파일과 견준다. 지금은 1.5배를 넘지 않고, 고치기 전에는 4배를 넘었다 */
const MAX_RATIO = 3;
/** 길이의 제곱으로 느려지는 것은 이만큼으로도 드러난다. 1MB를 다 채우면 CI에서 1분 넘게 걸린다 */
const BYTES = SCHEMA_FILE_MAX_BYTES / 8;
/** 닮은 파일과 견주는 것은 느려지는 폭이 작아 더 크게 채운다 */
const LINE_BYTES = SCHEMA_FILE_MAX_BYTES / 4;
const KEY_BYTES = SCHEMA_FILE_MAX_BYTES / 2;
const HALF = 0.5;

function cpuNow(): number {
  const { user, system } = process.threadCpuUsage();
  return (user + system) / MICROS_PER_MS;
}

/** work가 쓴 CPU 시간(ms). 벽시계로 재면 함께 도는 테스트의 부하까지 센다 */
function cpuMs(work: () => void): number {
  // 읽기를 그만두는 제한(IssueLog)도 CPU 시간으로 세게 한다. 아니면 바쁜 CI에서 먼저 걸린다
  const clock = vi.spyOn(performance, 'now').mockImplementation(cpuNow);
  try {
    const before = cpuNow();
    work();
    return cpuNow() - before;
  } finally {
    clock.mockRestore();
  }
}

const fill = (part: string, bytes = BYTES) =>
  part.repeat(Math.floor(bytes / part.length));

/** 견주는 파일. 두 문법으로 모두 읽을 때 가장 오래 걸리는 축에 든다 */
const baseFile = (bytes: number) => `Ref: ${fill('a.', bytes)} > b.c`;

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
  속성: `model A { x Int ${fill('@a(')} }`,
};

/** line(0), line(1) …을 bytes만큼 잇는다 */
function lines(line: (index: number) => string, bytes = BYTES): string {
  const parts: string[] = [];
  for (let size = 0; size < bytes; size += parts.at(-1)!.length) {
    parts.push(line(parts.length));
  }
  return parts.join('');
}
const intColumns = (bytes: number) => lines((i) => `c${i} Int\n`, bytes);

/** 줄 · 필드마다 전체를 훑으면 길이의 제곱으로 느려지는 파일 */
const REPEATED = {
  '자기를 가리키는 목록': `model A { id Int @id\n${lines((i) => `r${i} A[]\n`)}}`,
  '이름 붙은 1:N': `model A { id Int @id\n${lines((i) => `r${i} B[] @relation("n${i}")\n`, BYTES * HALF)}}
model B { id Int @id\n${lines((i) => `r${i} A @relation("n${i}", fields: [id], references: [id])\n`, BYTES * HALF)}}`,
  '이름 붙은 N:M과 많은 컬럼': `model A { id Int @id\n${intColumns(BYTES * HALF)}${lines((i) => `r${i} B[] @relation("n${i}")\n`, BYTES / 4)}}
model B { id Int @id\n${lines((i) => `r${i} A[] @relation("n${i}")\n`, BYTES / 4)}}`,
  '모델 밖의 주석 줄': lines(() => '/// x\n'),
  '모델 안의 주석 줄': `model A {\n${lines(() => '/// x\n')}id Int @id }`,
  'indexes 줄': `Table a {\n${lines((i) => `c${i} int\n`, BYTES * HALF)}indexes {\n${lines((i) => `zz${i}\n`, BYTES * HALF)}}}`,
};

/** 컬럼 이름 전부를 함수의 인수로 펼치면 호출 스택이 넘치는 파일. 그만큼 많아야 해서 줄이지 않는다 */
const SPREAD = {
  '짧은 indexes 줄': `Table a {\nx int\nindexes {\n${lines(() => 'x\n', SCHEMA_FILE_MAX_BYTES * HALF)}}}`,
  '컬럼 전부를 묶은 관계': `Table a { x int }\nRef: a.(${lines(() => 'x,', SCHEMA_FILE_MAX_BYTES * HALF)}) > a.(${lines(() => 'x,', SCHEMA_FILE_MAX_BYTES * HALF)})`,
};

const modelLines = (line: string) =>
  `model A {\n${intColumns(LINE_BYTES * HALF)}${lines(() => line, LINE_BYTES * HALF)}}`;
const keyColumns = (attribute: string) => `model A { id Int @id }
model B {\n${lines((i) => `c${i} Int ${attribute}\n`, KEY_BYTES * HALF)}${lines((i) => `r${i} A @relation(fields: [zz], references: [id])\n`, KEY_BYTES * HALF)}}`;
/** 컬럼 전부를 PK로 묶은 테이블 */
const keyTable = (name: string, bytes: number) =>
  `Table ${name} {\n${lines((i) => `c${i} int\n`, bytes)}indexes { (${lines((i) => `c${i},`, bytes)}) [pk] }}\n`;
const SMALL_TABLES = 100;
const smallKeyTables = Array.from({ length: SMALL_TABLES }, (_, i) =>
  keyTable(`t${i}`, (KEY_BYTES * HALF) / SMALL_TABLES),
).join('');

/** [느려질 수 있는 파일, 길이가 비슷하고 그 반복만 없는 파일] */
const COMPARED = {
  '@@id 줄': [modelLines('@@id([c0])\n'), modelLines('@@index([c0])\n')],
  '@@unique 줄': [
    modelLines('@@unique([zz])\n'),
    modelLines('@@index([zz])\n'),
  ],
  'UNIQUE 컬럼과 관계': [keyColumns('@unique'), keyColumns('')],
  '컬럼 전부를 묶은 PK': [keyTable('a', KEY_BYTES * HALF), smallKeyTables],
} as const;

/** 컬럼마다 관계선 전부를 훑으면 느려진다 */
const TABLES = 8_000;
const PARENT = 'ref: > t0.id';

/** 테이블이 많은 파일을 읽고 반영해 화면 모델을 만든다. setting은 parent_id의 설정 */
function openTables(setting: string): void {
  const table = (index: number) =>
    `Table t${index} {\n  id uuid [pk]\n  parent_id uuid [${setting}]\n}\n`;
  const text = Array.from({ length: TABLES }, (_, i) => table(i)).join('');
  const doc = newErdDoc();
  const { source } = parseDbml(text);
  applyErdImport(doc, planErdImport(selectErd(doc), source), new Map());
  const { cards, relations } = createErdModelSelector()(doc);
  expect(cards.size).toBe(TABLES);
  expect(relations).toHaveLength(setting === PARENT ? TABLES : 0);
}

/** slow가 plain의 몇 배 걸리는지. plain을 먼저 한 번 돌려 첫 실행의 느림을 뺀다 */
function ratioOf(slow: () => void, plain: () => void): number {
  cpuMs(plain);
  const base = cpuMs(plain);
  return cpuMs(slow) / base;
}

const parserOf = (text: string) =>
  text.includes('Table a') ? parseDbml : parsePrisma;

/** 두 문법으로 모두 읽는다 */
function readBoth(text: string): void {
  expect(parseDbml(text).source.partial).toBe(true);
  parsePrisma(text);
}

/** 여러 번 잰 값의 가운데. 첫 실행의 느림과 한 번 튄 값을 뺀다 */
function baseTime(bytes: number): number {
  const text = baseFile(bytes);
  const times = Array.from({ length: BASE_RUNS }, () =>
    cpuMs(() => readBoth(text)),
  );
  return times.toSorted((a, b) => a - b)[Math.floor(BASE_RUNS / 2)] ?? 0;
}

describe('큰 파일 · 깊은 중첩', { timeout: WAIT_MS }, () => {
  let base = 0;
  beforeAll(() => {
    base = baseTime(BYTES);
  }, WAIT_MS);

  it('견주는 파일도 길이에 비례해 끝난다', () => {
    expect(base).toBeLessThan(BASE_LIMIT_MS);
    expect(base / baseTime(BYTES / GROWTH)).toBeLessThan(MAX_GROWTH);
  });

  it.each(Object.entries(HOSTILE))(
    '%s로 가득 찬 파일도 멈추지 않는다',
    (_name, text) => {
      expect(cpuMs(() => readBoth(text)) / base).toBeLessThan(MAX_RATIO);
    },
  );

  it.each(Object.entries(REPEATED))(
    '%s로 가득 찬 파일도 길이에 비례해 끝난다',
    (_name, text) => {
      const spent = cpuMs(() => {
        parserOf(text)(text);
      });
      expect(spent / base).toBeLessThan(MAX_RATIO);
    },
  );

  it.each(Object.entries(SPREAD))(
    '%s로 가득 찬 파일도 오류 없이 읽는다',
    (_name, text) => {
      expect(() => parseDbml(text)).not.toThrow();
    },
  );

  it.each(Object.entries(COMPARED))(
    '%s로 가득 찬 파일도 닮은 파일만큼 빨리 읽는다',
    (_name, [text, plain]) => {
      const parse = parserOf(text);
      const ratio = ratioOf(
        () => parse(text),
        () => parse(plain),
      );
      expect(ratio).toBeLessThan(MAX_RATIO);
    },
  );

  it('테이블이 많은 파일은 관계선이 있어도 없을 때만큼 빨리 화면 모델이 된다', () => {
    const ratio = ratioOf(
      () => openTables(PARENT),
      () => openTables('not null'),
    );
    expect(ratio).toBeLessThan(MAX_RATIO);
  });
});
