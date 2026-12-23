import {
  isMark,
  Mark,
  nextDepth,
  splitBy,
} from '@/editors/erd/exchange/lib/statements';
import { type Token, TokenKind } from '@/editors/erd/exchange/lib/tokens';

/** `@relation(fields: [a])` · `@@id([a, b])` · `@db.VarChar(255)` 하나 */
export interface Attribute {
  /** `relation` · `@id`(모델 전체에 붙는 `@@id`) · `db.VarChar` */
  readonly name: string;
  readonly args: readonly Token[];
}

const BLOCK_PREFIX = '@';
/** `@@id`의 `@@` · `.이름`이 차지하는 토큰 수 */
const PAIR = 2;

/** `(`부터 짝이 맞는 `)`까지의 다음 자리 */
function groupEnd(tokens: readonly Token[], open: number): number {
  let depth = 0;
  for (let at = open; at < tokens.length; at += 1) {
    const token = tokens[at];
    depth = token ? nextDepth(depth, token) : depth;
    if (depth === 0) {
      return at + 1;
    }
  }
  return tokens.length;
}

/** `db.VarChar`처럼 점으로 이은 이름의 다음 자리 */
function nameEnd(tokens: readonly Token[], start: number): number {
  let at = start + 1;
  while (isMark(tokens[at], Mark.Dot)) {
    at += PAIR;
  }
  return at;
}

/** 토큰을 속성으로 나눈다. 속성이 아닌 것이 섞여 있으면 null */
export function attributesOf(tokens: readonly Token[]): Attribute[] | null {
  const attributes: Attribute[] = [];
  let at = 0;
  while (at < tokens.length) {
    const block = isMark(tokens[at + 1], Mark.At);
    const start = at + (block ? PAIR : 1);
    if (
      !isMark(tokens[at], Mark.At) ||
      tokens[start]?.kind !== TokenKind.Word
    ) {
      return null;
    }
    const named = nameEnd(tokens, start);
    const words = tokens.slice(start, named).map(({ value }) => value);
    const open = isMark(tokens[named], Mark.OpenGroup);
    at = open ? groupEnd(tokens, named) : named;
    attributes.push({
      name: `${block ? BLOCK_PREFIX : ''}${words.join('')}`,
      args: open ? tokens.slice(named + 1, at - 1) : [],
    });
  }
  return attributes;
}

const UNNAMED = '';

/** 쉼표로 나눈 인자. 이름 없는 첫 인자는 빈 이름이다 */
export function argsOf(
  attribute: Attribute | undefined,
): ReadonlyMap<string, readonly Token[]> {
  return new Map(
    splitBy(attribute?.args ?? [], Mark.Comma).map((part) => {
      const [name, colon, ...value] = part;
      return isMark(colon, Mark.Colon)
        ? [name?.value ?? UNNAMED, value]
        : [UNNAMED, part];
    }),
  );
}

/** 이름 없는 인자나 key 인자: `@default(0)` · `@default(value: 0)` */
export function argOf(
  attribute: Attribute | undefined,
  key: string,
): readonly Token[] {
  const args = argsOf(attribute);
  return args.get(UNNAMED) ?? args.get(key) ?? [];
}

/** 이름 없는 인자나 key 인자의 첫 글자값: `@map("user_id")` · `@map(name: "user_id")` */
export function textArg(
  attribute: Attribute | undefined,
  key: string,
): string | null {
  return argOf(attribute, key)[0]?.value ?? null;
}

/** 순서와 상관없이 같은 필드 묶음이면 같은 글 */
export const fieldSetKey = (fields: readonly string[]) =>
  JSON.stringify([...fields].sort());

/** 속성마다 읽는 인자. 이름 없는 인자는 늘 읽는다 */
const READ_ARGS: ReadonlyMap<string, readonly string[]> = new Map([
  ['relation', ['name', 'fields', 'references', 'onDelete']],
  ['default', ['value']],
  ['map', ['name']],
  ['@map', ['name']],
  ['@id', ['fields']],
  ['@unique', ['fields']],
]);

/** 읽지 않고 버리는 인자 이름: `onUpdate` · `map` · `[a(sort: Desc)]`의 `sort` */
export function ignoredArgs(attribute: Attribute): string[] {
  const read = READ_ARGS.get(attribute.name) ?? [];
  const args = argsOf(attribute);
  const options = [...args.values()]
    .filter((value) => isMark(value[0], Mark.OpenList))
    .flatMap((value) => splitBy(value.slice(1, -1), Mark.Comma))
    .filter((part) => isMark(part[1], Mark.OpenGroup))
    .map(([, , option]) => option?.value ?? '');
  const names = [...args.keys()].filter(
    (name) => name !== UNNAMED && !read.includes(name),
  );
  return [...new Set([...names, ...options])];
}

/** `[a, b(sort: Desc)]`의 이름들 */
export function fieldList(
  attribute: Attribute | undefined,
  key: string,
): string[] {
  const args = argsOf(attribute);
  const list = args.get(key) ?? args.get(UNNAMED) ?? [];
  return isMark(list[0], Mark.OpenList)
    ? splitBy(list.slice(1, -1), Mark.Comma).map((part) => part[0]?.value ?? '')
    : [];
}
