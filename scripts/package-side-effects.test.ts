import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = new URL('../', import.meta.url).pathname;

/** "sideEffects": false로 표시해 번들러가 쓰지 않는 파일을 빼는 패키지(W13-fix8) */
const SIDE_EFFECT_FREE_PACKAGES = ['packages/doc-model', 'packages/schema'];

/** import만으로 바깥 상태를 바꾸는 코드 */
const GLOBAL_TOUCH =
  /globalThis|window\.|prototype|globalRegistry|z\.config|\.register\(|\.meta\(/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return sourceFiles(path);
    }
    return path.endsWith('.ts') && !path.endsWith('.test.ts') ? [path] : [];
  });
}

const DECLARATIONS: ((statement: ts.Statement) => boolean)[] = [
  (statement) =>
    ts.isImportDeclaration(statement) && statement.importClause !== undefined,
  ts.isExportDeclaration,
  ts.isExportAssignment,
  ts.isVariableStatement,
  ts.isFunctionDeclaration,
  ts.isClassDeclaration,
  ts.isInterfaceDeclaration,
  ts.isTypeAliasDeclaration,
  ts.isEnumDeclaration,
  ts.isModuleDeclaration,
];

function isDeclaration(statement: ts.Statement): boolean {
  return DECLARATIONS.some((matches) => matches(statement));
}

function sideEffects(path: string): string[] {
  const text = readFileSync(path, 'utf8');
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const statements = source.statements
    .filter((statement) => !isDeclaration(statement))
    .map((statement) => statement.getText().split('\n')[0] ?? '');
  const touches = text.split('\n').filter((line) => GLOBAL_TOUCH.test(line));
  const file = path.slice(REPO_ROOT.length);
  return [...statements, ...touches].map((found) => `${file}: ${found}`);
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
    expect(sourceFiles(join(root, 'src')).flatMap(sideEffects)).toEqual([]);
  });
});
