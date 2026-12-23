import type { ErdImportEnd } from '@polaris/doc-model';
import { ErdOnDelete } from '@polaris/schema';
import type { DraftRelation } from '@/editors/erd/exchange/lib/import-draft';
import {
  isMark,
  Mark,
  nextDepth,
  splitBy,
} from '@/editors/erd/exchange/lib/statements';
import { type Token, TokenKind } from '@/editors/erd/exchange/lib/tokens';

const NAME_KINDS: ReadonlySet<TokenKind> = new Set([
  TokenKind.Word,
  TokenKind.Quoted,
]);
const DEFAULT_SCHEMA = 'public';

export const isName = (token: Token | undefined): token is Token =>
  token !== undefined && NAME_KINDS.has(token.kind);

/** `[pk, note: 'x']`의 한 조각. 이름은 소문자 낱말을 빈칸으로 이은 것(`not null`) */
export interface Setting {
  readonly name: string;
  readonly value: readonly Token[];
}

function settingOf(tokens: readonly Token[]): Setting {
  const colon = tokens.findIndex((token) => isMark(token, Mark.Colon));
  const words = colon === -1 ? tokens : tokens.slice(0, colon);
  return {
    name: words.map(({ value }) => value.toLowerCase()).join(' '),
    value: colon === -1 ? [] : tokens.slice(colon + 1),
  };
}

const DIGITS = /^\d+$/;

/** index의 `[`가 배열 타입(`int[]` · `int[3]`)의 것인지 */
function opensArraySize(tokens: readonly Token[], index: number): boolean {
  const inside = index + 1;
  const next = tokens[inside];
  return (
    isMark(next, Mark.CloseList) ||
    (DIGITS.test(next?.value ?? '') &&
      isMark(tokens[inside + 1], Mark.CloseList))
  );
}

/** 줄 끝의 `[ … ]` 설정을 떼어 낸다 */
export function splitSettings(tokens: readonly Token[]): {
  main: readonly Token[];
  settings: readonly Setting[];
} {
  let depth = 0;
  for (const [index, token] of tokens.entries()) {
    const opens = depth === 0 && isMark(token, Mark.OpenList);
    if (opens && !opensArraySize(tokens, index)) {
      const inside = tokens.slice(index + 1, -1);
      const settings = splitBy(inside, Mark.Comma).map(settingOf);
      return { main: tokens.slice(0, index), settings };
    }
    depth = nextDepth(depth, token);
  }
  return { main: tokens, settings: [] };
}

/** `schema.name` → 파일 안 이름. 기본 스키마(public)는 뺀다 */
export function tableKey(parts: readonly string[]): string {
  const [schema, ...rest] = parts;
  return schema === DEFAULT_SCHEMA && rest.length > 0
    ? rest.join(Mark.Dot)
    : parts.join(Mark.Dot);
}

/** `a.b` 이름 조각들. 이름과 점이 번갈아 나오지 않으면 null */
export function pathOf(tokens: readonly Token[]): string[] | null {
  const parts = splitBy(tokens, Mark.Dot);
  const names = parts.flatMap((part) =>
    part.length === 1 && isName(part[0]) ? [part[0].value] : [],
  );
  const dots = tokens.length - names.length;
  const wellFormed = names.length === parts.length && dots === names.length - 1;
  return wellFormed ? names : null;
}

/** 괄호로 묶은 이름들 `(a, b)` 또는 이름 하나 */
export function nameList(tokens: readonly Token[]): string[] | null {
  const grouped = isMark(tokens[0], Mark.OpenGroup);
  if (grouped && !isMark(tokens.at(-1), Mark.CloseGroup)) {
    return null;
  }
  const parts = grouped ? splitBy(tokens.slice(1, -1), Mark.Comma) : [tokens];
  const names = parts.flatMap((part) =>
    part.length === 1 && isName(part[0]) ? [part[0].value] : [],
  );
  return names.length > 0 && names.length === parts.length ? names : null;
}

export interface RefSide {
  readonly table: string;
  readonly columns: readonly string[];
}

/** 관계의 한쪽 `schema.table.column` · `table.(a, b)` */
export function refSide(tokens: readonly Token[]): RefSide | null {
  const parts = splitBy(tokens, Mark.Dot);
  const columns = nameList(parts.at(-1) ?? []);
  const table = parts.slice(0, -1).flatMap((part) => pathOf(part) ?? []);
  return columns && table.length > 0 && table.length === parts.length - 1
    ? { table: tableKey(table), columns }
    : null;
}

const Operator = { Many: '<', One: '>', Same: '-', Both: '<>' } as const;
const OPERATOR_MARKS: ReadonlySet<string> = new Set([
  Operator.Many,
  Operator.One,
  Operator.Same,
]);

export interface RefLine {
  readonly left: readonly Token[];
  readonly operator: string;
  readonly right: readonly Token[];
}

/** `a.b > c.d`를 연산자에서 나눈다 */
export function splitRef(tokens: readonly Token[]): RefLine | null {
  const at = tokens.findIndex(
    ({ kind, value }) => kind === TokenKind.Symbol && OPERATOR_MARKS.has(value),
  );
  if (at === -1) {
    return null;
  }
  const [first, second, ...rest] = tokens.slice(at);
  const left = tokens.slice(0, at);
  if (isMark(first, Operator.Many) && isMark(second, Operator.One)) {
    return { left, operator: Operator.Both, right: rest };
  }
  return { left, operator: first?.value ?? '', right: tokens.slice(at + 1) };
}

/** 관계 설정 중 가져오는 것 */
export const DELETE = 'delete';

/** `delete: set null`. 없으면 null, 모르는 값이면 undefined */
export function onDeleteOf(
  settings: readonly Setting[],
): ErdOnDelete | null | undefined {
  const rule = settings.find(({ name }) => name === DELETE);
  if (!rule) {
    return null;
  }
  const words = rule.value.map(({ value }) => value.toLowerCase()).join('_');
  return ErdOnDelete.safeParse(words).data;
}

type Shape = Pick<DraftRelation, 'cardinality'> & { readonly flip: boolean };

/** 연산자 → 관계. flip이면 왼쪽이 N(외래키) 쪽이다. `-`는 DBML 공식 도구처럼 오른쪽을 외래키로 본다 */
const SHAPES: Readonly<Record<string, Shape>> = {
  [Operator.Many]: { cardinality: 'one_to_many', flip: false },
  [Operator.One]: { cardinality: 'one_to_many', flip: true },
  [Operator.Same]: { cardinality: 'one_to_one', flip: false },
  [Operator.Both]: { cardinality: 'many_to_many', flip: false },
};

export interface RefPair {
  readonly left: RefSide;
  readonly operator: string;
  readonly right: RefSide;
}

/** 컬럼 설정 `[ref: - a.b]`. 1:1이면 설정을 적은 컬럼이 외래키다 */
export const inlineRef = (
  own: RefSide,
  operator: string,
  other: RefSide,
): RefPair =>
  operator === Operator.Same
    ? { left: other, operator, right: own }
    : { left: own, operator, right: other };

/** 두 쪽의 컬럼을 짝지어 관계선으로. 여러 컬럼을 묶은 관계는 짝마다 선 하나다. 개수가 다르면 null */
export function refRelations({
  left,
  operator,
  right,
}: RefPair): Pick<DraftRelation, 'from' | 'to' | 'cardinality'>[] | null {
  const shape = SHAPES[operator];
  if (!shape || left.columns.length !== right.columns.length) {
    return null;
  }
  const { cardinality, flip } = shape;
  return left.columns.map((column, index) => {
    const a: ErdImportEnd = { table: left.table, column };
    const b: ErdImportEnd = {
      table: right.table,
      column: right.columns[index] ?? '',
    };
    return flip
      ? { from: b, to: a, cardinality }
      : { from: a, to: b, cardinality };
  });
}
