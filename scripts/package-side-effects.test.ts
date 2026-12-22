import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { importSideEffects } from './repo-rules/import-side-effects.ts';

const REPO_ROOT = new URL('../', import.meta.url).pathname;

/** "sideEffects": false로 표시해 번들러가 쓰지 않는 파일을 빼는 패키지(W13-fix8) */
const SIDE_EFFECT_FREE_PACKAGES = ['packages/doc-model', 'packages/schema'];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return sourceFiles(path);
    }
    return path.endsWith('.ts') && !path.endsWith('.test.ts') ? [path] : [];
  });
}

describe.each(SIDE_EFFECT_FREE_PACKAGES)('%s', (pkg) => {
  const root = join(REPO_ROOT, pkg);

  it('package.json에 "sideEffects": false가 있다', () => {
    const manifest = JSON.parse(
      readFileSync(join(root, 'package.json'), 'utf8'),
    ) as { sideEffects?: unknown };
    expect(manifest.sideEffects).toBe(false);
  });

  it('import만으로 실행되는 코드(값 없는 import · 최상위 실행문 · 전역 등록)가 없다', () => {
    const files = sourceFiles(join(root, 'src')).map((path) => ({
      path: path.slice(REPO_ROOT.length),
      text: readFileSync(path, 'utf8'),
    }));
    expect(importSideEffects(files)).toEqual([]);
  });
});

describe('importSideEffects', () => {
  const found = (text: string) =>
    importSideEffects([{ path: 'sample.ts', text }]);

  it.each([
    ['값 없는 import', `import './register';`],
    ['최상위 실행문', `register();`],
    [
      '패키지 밖의 함수로 만든 값',
      `import { register } from './r';\nconst x = register();`,
    ],
    ['객체 안에서 부른 패키지 밖의 함수', `const x = { a: register() };`],
    [
      '전역을 바꾸는 이 파일의 함수',
      `const add = () => { globalThis.a = 1; };\nconst x = add();`,
    ],
    ['바로 부르는 함수', `const x = (() => { window.a = 1; })();`],
    ['zod 전역 등록', `const X = z.string().meta({ id: 'X' });`],
  ])('%s: 찾는다', (_, text) => {
    expect(found(text)).toHaveLength(1);
  });

  it.each([
    [
      '함수 안의 prototype 읽기',
      `export function has(o: object) {\n  return Object.prototype.hasOwnProperty.call(o, 'a');\n}`,
    ],
    ['함수 안의 패키지 밖 함수', `const x = () => register();`],
    [
      '메서드 인자로 넘긴 함수 안의 코드',
      `const X = z.string().refine((v) => check(v));`,
    ],
    [
      '바깥을 바꾸지 않는 이 파일의 함수',
      `const x = pageOf(1);\nfunction pageOf(n: number) { return { n }; }`,
    ],
    [
      '스키마 · 내장 값',
      `const X = z.object({ a: z.string() });\nconst S = new Set([1]);\nconst Y = Symbol('y');`,
    ],
  ])('%s: 넘어간다', (_, text) => {
    expect(found(text)).toEqual([]);
  });

  it('같은 패키지 다른 파일의 함수는 몸통을 보고 가린다', () => {
    const caller = { path: 'a.ts', text: 'export const x = make();' };
    const pure = { path: 'b.ts', text: 'export const make = () => ({});' };
    const global = {
      path: 'b.ts',
      text: 'export function make() { globalThis.a = 1; }',
    };
    expect(importSideEffects([caller, pure])).toEqual([]);
    expect(importSideEffects([caller, global])).toEqual(['a.ts: x = make()']);
  });
});
