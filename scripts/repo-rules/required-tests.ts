import type { Violation } from './types.ts';

/** 파일마다 같은 이름의 테스트가 있어야 하는 폴더 (T-2) */
export const REQUIRED_TEST_DIRS = [
  'packages/schema/src/doc-ops/',
  'apps/api/src/mcp/tools/',
];

const TS_SOURCE = /\.ts$/;
const NOT_SOURCE = /(\.test\.ts|\.d\.ts|\/index\.ts)$/;

function testPathOf(source: string): string {
  return source.replace(TS_SOURCE, '.test.ts');
}

function needsTest(path: string): boolean {
  return (
    REQUIRED_TEST_DIRS.some((dir) => path.startsWith(dir)) &&
    TS_SOURCE.test(path) &&
    !NOT_SOURCE.test(path)
  );
}

export function checkRequiredTests(files: string[]): Violation[] {
  const present = new Set(files);
  const missing = files
    .filter(needsTest)
    .filter((path) => !present.has(testPathOf(path)));
  if (missing.length === 0) {
    return [];
  }
  return [
    {
      rule: 'required-tests',
      message:
        '문서 연산(doc-ops)과 MCP 도구는 파일마다 같은 이름의 *.test.ts가 있어야 한다(T-2). 아래 파일 옆에 테스트 파일을 만들어라.',
      files: missing.map(testPathOf),
    },
  ];
}
