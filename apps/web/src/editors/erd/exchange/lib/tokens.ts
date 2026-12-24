import type { ImportIssue } from '@/editors/erd/exchange/lib/import-issue';

export const TokenKind = {
  Word: 'word',
  /** '…' · '''…''' */
  Text: 'text',
  /** "…": DBML은 이름, Prisma는 글 */
  Quoted: 'quoted',
  /** `…` */
  Code: 'code',
  /** 한 글자 기호 */
  Symbol: 'symbol',
  NewLine: 'newLine',
  /** 문서 주석 */
  Doc: 'doc',
} as const;
export type TokenKind = (typeof TokenKind)[keyof typeof TokenKind];

export interface Token {
  readonly kind: TokenKind;
  /** 따옴표를 벗긴 값 */
  readonly value: string;
  /** 원문에서의 자리 */
  readonly start: number;
  readonly end: number;
  readonly line: number;
}

export interface Tokens {
  /** 줄바꿈을 \n으로 맞추고 NUL을 뺀 원문. Token의 start · end가 가리킨다 */
  readonly text: string;
  readonly tokens: readonly Token[];
  readonly issues: readonly ImportIssue[];
}

interface Rule {
  readonly pattern: RegExp;
  /** null이면 버린다(빈칸 · 주석) */
  readonly kind: TokenKind | null;
  /** 따옴표 안의 이스케이프를 푼다. 없으면 unescape */
  readonly decode?: (text: string) => string;
}

/** 여러 줄에 걸치는 것. 닫는 표시를 못 찾으면 파일 끝까지로 본다 */
const SPANS = [
  { open: '/*', close: '*/', kind: null },
  { open: "'''", close: "'''", kind: TokenKind.Text },
] as const;

/** 식(`…`) 안에서는 백틱만 \`로 적는다. 다른 백슬래시는 식의 것이다 */
const ESCAPED_BACKTICK = /\\`/g;
const decodeCode = (text: string) => text.replace(ESCAPED_BACKTICK, '`');

const DOC: Rule = { pattern: /\/\/\/ ?([^\n]*)/y, kind: TokenKind.Doc };
const RULES: readonly Rule[] = [
  { pattern: /\n/y, kind: TokenKind.NewLine },
  { pattern: /[^\S\n]+/y, kind: null },
  { pattern: /\/\/[^\n]*/y, kind: null },
  { pattern: /'((?:[^'\\\n]|\\.)*)'/y, kind: TokenKind.Text },
  { pattern: /"((?:[^"\\\n]|\\.)*)"/y, kind: TokenKind.Quoted },
  {
    pattern: /`((?:\\`|[^`\n])*)`/y,
    kind: TokenKind.Code,
    decode: decodeCode,
  },
  { pattern: /[\p{L}\p{N}_$]+/uy, kind: TokenKind.Word },
];
/** 닫지 않은 따옴표: 그 줄 끝까지 버리고 알린다 */
const UNCLOSED_QUOTE = /['"`][^\n]*/y;
const SYMBOL: Rule = { pattern: /[^]/uy, kind: TokenKind.Symbol };

const ESCAPES: Readonly<Record<string, string>> = { n: '\n', t: '\t', r: '' };
const ESCAPED = /\\([^])/g;
const unescape = (text: string) =>
  text.replace(ESCAPED, (_, char: string) => ESCAPES[char] ?? char);

function matchAt(pattern: RegExp, text: string, at: number) {
  pattern.lastIndex = at;
  return pattern.exec(text);
}

function countLines(text: string): number {
  let count = 0;
  for (
    let at = text.indexOf('\n');
    at !== -1;
    at = text.indexOf('\n', at + 1)
  ) {
    count += 1;
  }
  return count;
}

interface Step {
  readonly end: number;
  readonly kind: TokenKind | null;
  readonly value: string;
  readonly problem?: string;
}

function spanAt(text: string, at: number): Step | null {
  const span = SPANS.find(({ open }) => text.startsWith(open, at));
  if (!span) {
    return null;
  }
  const from = at + span.open.length;
  const close = text.indexOf(span.close, from);
  if (close === -1) {
    const problem = `${span.open} 를 닫지 않아 아래를 읽지 못했습니다`;
    return { end: text.length, kind: null, value: '', problem };
  }
  return {
    end: close + span.close.length,
    kind: span.kind,
    value: unescape(text.slice(from, close)).trim(),
  };
}

function ruleAt(text: string, at: number, rules: readonly Rule[]): Step {
  for (const { pattern, kind, decode = unescape } of rules) {
    const match = matchAt(pattern, text, at);
    if (match) {
      const value = match[1] === undefined ? match[0] : decode(match[1]);
      return { end: at + match[0].length, kind, value };
    }
  }
  const unclosed = matchAt(UNCLOSED_QUOTE, text, at);
  if (unclosed) {
    const problem = '따옴표를 닫지 않아 이 줄의 나머지를 읽지 못했습니다';
    return { end: at + unclosed[0].length, kind: null, value: '', problem };
  }
  const symbol = matchAt(SYMBOL.pattern, text, at)?.[0] ?? '';
  return { end: at + symbol.length, kind: SYMBOL.kind, value: symbol };
}

/** DB가 받지 않는 글자. 문서에 들어가면 그 뒤로 저장되지 않는다 */
export const NUL = '\0';
const NUL_REMOVED = '쓸 수 없는 글자(NUL)를 빼고 읽었습니다';

const nulIssues = (text: string): ImportIssue[] =>
  text
    .split('\n')
    .flatMap((each, index) =>
      each.includes(NUL)
        ? [{ line: index + 1, message: NUL_REMOVED, unread: false }]
        : [],
    );

/** DBML · Prisma schema를 낱말로 나눈다. 한 번만 앞으로 훑어 큰 파일도 길이에 비례해 끝난다 */
export function tokenize(source: string, docComments: boolean): Tokens {
  const raw = source.replace(/\r\n?/g, '\n');
  const text = raw.replaceAll(NUL, '');
  const rules = docComments ? [DOC, ...RULES] : RULES;
  const tokens: Token[] = [];
  const issues = nulIssues(raw);
  let line = 1;
  let at = 0;
  while (at < text.length) {
    const { end, kind, value, problem } =
      spanAt(text, at) ?? ruleAt(text, at, rules);
    if (kind !== null) {
      tokens.push({ kind, value, start: at, end, line });
    }
    if (problem !== undefined) {
      issues.push({ line, message: problem, unread: true });
    }
    line += countLines(text.slice(at, end));
    at = end;
  }
  return { text, tokens, issues };
}
