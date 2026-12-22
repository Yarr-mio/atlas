import ts from 'typescript';
import type { SourceFile } from './global-db.ts';

/** 바깥 상태를 바꾸는 코드 */
const GLOBAL_TOUCH =
  /globalThis|window\.|\.prototype(?:\.\w+|\[[^\]]+\])?\s*=(?!=)|globalRegistry|z\.config|\.register\(|\.meta\(/;

/** 불러도 바깥 상태가 그대로인 내장 함수 */
const PURE_BUILTINS = new Set(['Symbol']);

type Functions = ReadonlyMap<string, ts.Node>;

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

function variables(source: ts.SourceFile): ts.VariableDeclaration[] {
  return source.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => [...statement.declarationList.declarations]);
}

/** 파일 최상위에 선언한 함수: 이름 → 선언 */
function declaredFunctions(source: ts.SourceFile): Functions {
  const found = new Map<string, ts.Node>();
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      found.set(statement.name.text, statement);
    }
  }
  for (const { name, initializer } of variables(source)) {
    if (
      ts.isIdentifier(name) &&
      initializer &&
      ts.isFunctionLike(initializer)
    ) {
      found.set(name.text, initializer);
    }
  }
  return found;
}

/** 초기값에서 import할 때 실행되는 노드. 함수 몸통은 부를 때 실행되므로 들어가지 않는다 */
function executedNodes(node: ts.Node): ts.Node[] {
  if (ts.isFunctionLike(node)) {
    return [];
  }
  const nodes = [node];
  ts.forEachChild(node, (child) => {
    nodes.push(...executedNodes(child));
  });
  return nodes;
}

/** 함수 몸통을 뺀 초기값의 글 */
function executedText(initializer: ts.Expression): string {
  const text = initializer.getSourceFile().text;
  let result = '';
  let from = initializer.getStart();
  const visit = (node: ts.Node) => {
    if (ts.isFunctionLike(node)) {
      result += text.slice(from, node.getStart());
      from = node.getEnd();
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(initializer);
  return result + text.slice(from, initializer.getEnd());
}

/** `이름()` · `(() => …)()`처럼 바로 부르는 함수가 바깥 상태를 바꾸지 않는다고 볼 수 없으면 참 */
function isUnsafeCall(node: ts.Node, functions: Functions): boolean {
  if (!ts.isCallExpression(node)) {
    return false;
  }
  let callee: ts.Expression = node.expression;
  while (ts.isParenthesizedExpression(callee)) {
    callee = callee.expression;
  }
  if (ts.isFunctionLike(callee)) {
    return GLOBAL_TOUCH.test(callee.getText());
  }
  if (!ts.isIdentifier(callee) || PURE_BUILTINS.has(callee.text)) {
    return false;
  }
  const declared = functions.get(callee.text);
  return declared === undefined || GLOBAL_TOUCH.test(declared.getText());
}

function touchesOutside(
  initializer: ts.Expression,
  functions: Functions,
): boolean {
  return (
    GLOBAL_TOUCH.test(executedText(initializer)) ||
    executedNodes(initializer).some((node) => isUnsafeCall(node, functions))
  );
}

const firstLine = (node: ts.Node) => node.getText().split('\n')[0] ?? '';

function fileSideEffects(
  source: ts.SourceFile,
  packageFunctions: Functions,
): string[] {
  const functions = new Map([
    ...packageFunctions,
    ...declaredFunctions(source),
  ]);
  const statements = source.statements.filter(
    (statement) => !isDeclaration(statement),
  );
  const initializers = variables(source).filter(
    ({ initializer }) => initializer && touchesOutside(initializer, functions),
  );
  return [...statements, ...initializers].map(
    (node) => `${source.fileName}: ${firstLine(node)}`,
  );
}

/**
 * 한 패키지에서 import만으로 바깥 상태를 바꾸는 최상위 코드의 첫 줄들: 선언이 아닌 문장, 전역을 건드리거나
 * 패키지 밖의 함수를 바로 부르는 변수 초기값. 함수 몸통은 초기값이 바로 부를 때만 본다
 */
export function importSideEffects(files: readonly SourceFile[]): string[] {
  const sources = files.map(({ path, text }) =>
    ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true),
  );
  const functions = new Map(
    sources.flatMap((source) => [...declaredFunctions(source)]),
  );
  return sources.flatMap((source) => fileSideEffects(source, functions));
}
