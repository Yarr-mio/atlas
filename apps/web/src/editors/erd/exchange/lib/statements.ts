import type { ImportIssue } from '@/editors/erd/exchange/lib/import-issue';
import { type Token, TokenKind } from '@/editors/erd/exchange/lib/tokens';

/** 한 줄(괄호 안에서는 줄을 넘긴다). 뒤에 `{ }`가 오면 그 안의 줄들이 body다 */
export interface Statement {
  readonly head: readonly Token[];
  body: Statement[] | null;
}

export const Mark = {
  OpenBlock: '{',
  CloseBlock: '}',
  OpenList: '[',
  CloseList: ']',
  OpenGroup: '(',
  CloseGroup: ')',
  Comma: ',',
  Colon: ':',
  Dot: '.',
  At: '@',
} as const;

const OPENING: ReadonlySet<string> = new Set([Mark.OpenList, Mark.OpenGroup]);
const CLOSING: ReadonlySet<string> = new Set([Mark.CloseList, Mark.CloseGroup]);

export const isMark = (token: Token | undefined, mark: string): boolean =>
  token?.kind === TokenKind.Symbol && token.value === mark;

/** 지난 토큰까지의 괄호 깊이를 다음 깊이로 */
export function nextDepth(depth: number, token: Token): number {
  if (token.kind !== TokenKind.Symbol) {
    return depth;
  }
  if (OPENING.has(token.value)) {
    return depth + 1;
  }
  return CLOSING.has(token.value) ? Math.max(0, depth - 1) : depth;
}

/** 여는 괄호 → 닫는 괄호 */
const PAIRS: ReadonlyMap<string, string> = new Map([
  [Mark.OpenList, Mark.CloseList],
  [Mark.OpenGroup, Mark.CloseGroup],
]);
const WRONG_BRACKET = '괄호의 짝이 맞지 않습니다';
const UNCLOSED_BRACKET = '괄호를 닫지 않았습니다';
const UNCLOSED_BLOCK = '{ 를 닫지 않았습니다';
const EXTRA_CLOSE = '짝이 없는 } 가 있습니다';

/** 토큰을 문장 나무로 묶는다. 스택을 직접 써서 깊은 중첩에서도 호출 스택이 넘치지 않는다 */
class StatementBuilder {
  readonly roots: Statement[] = [];
  readonly issues: ImportIssue[] = [];
  private readonly open: { list: Statement[]; line: number }[] = [];
  private list = this.roots;
  private head: Token[] = [];
  /** 열린 괄호들이 기다리는 닫는 괄호 */
  private closers: string[] = [];
  private mismatched = false;

  add(token: Token): void {
    if (isMark(token, Mark.OpenBlock)) {
      this.enter(token.line);
    } else if (isMark(token, Mark.CloseBlock)) {
      this.leave(token.line);
    } else if (token.kind === TokenKind.NewLine) {
      if (this.closers.length === 0) {
        this.flush();
      }
    } else {
      this.matchBracket(token);
      this.head.push(token);
    }
  }

  private matchBracket(token: Token): void {
    if (token.kind !== TokenKind.Symbol) {
      return;
    }
    const closer = PAIRS.get(token.value);
    if (closer !== undefined) {
      this.closers.push(closer);
    } else if (CLOSING.has(token.value)) {
      this.mismatched ||= this.closers.pop() !== token.value;
    }
  }

  finish(): void {
    this.flush();
    const [outermost] = this.open;
    if (outermost) {
      this.report(outermost.line, UNCLOSED_BLOCK);
    }
  }

  private report(line: number, message: string): void {
    this.issues.push({ line, message, unread: true });
  }

  private flush(): Statement | null {
    const { head } = this;
    const line = head[0]?.line ?? 1;
    if (this.mismatched) {
      this.report(line, WRONG_BRACKET);
    } else if (this.closers.length > 0) {
      this.report(line, UNCLOSED_BRACKET);
    }
    this.head = [];
    this.closers = [];
    this.mismatched = false;
    if (head.length === 0) {
      return null;
    }
    const statement: Statement = { head, body: null };
    this.list.push(statement);
    return statement;
  }

  /** `{`가 다음 줄에 오면 바로 앞 줄의 블록이다 */
  private enter(line: number): void {
    const last = this.flush() ?? this.list.at(-1);
    const owner: Statement =
      last && last.body === null ? last : { head: [], body: null };
    if (owner !== last) {
      this.list.push(owner);
    }
    owner.body = [];
    this.open.push({ list: this.list, line });
    this.list = owner.body;
  }

  private leave(line: number): void {
    this.flush();
    const outer = this.open.pop();
    if (outer) {
      this.list = outer.list;
    } else {
      this.report(line, EXTRA_CLOSE);
    }
  }
}

export function toStatements(tokens: readonly Token[]) {
  const builder = new StatementBuilder();
  for (const token of tokens) {
    builder.add(token);
  }
  builder.finish();
  return { statements: builder.roots, issues: builder.issues };
}

/** 괄호 밖의 separator에서 나눈다. 빈 조각은 뺀다 */
export function splitBy(
  tokens: readonly Token[],
  separator: string,
): readonly Token[][] {
  const parts: Token[][] = [[]];
  let depth = 0;
  for (const token of tokens) {
    if (depth === 0 && isMark(token, separator)) {
      parts.push([]);
    } else {
      parts.at(-1)?.push(token);
    }
    depth = nextDepth(depth, token);
  }
  return parts.filter((part) => part.length > 0);
}

/** 토큰들이 차지하는 원문 그대로 */
export function sourceOf(text: string, tokens: readonly Token[]): string {
  const [first] = tokens;
  const last = tokens.at(-1);
  return first && last ? text.slice(first.start, last.end) : '';
}
