import {
  type Attribute,
  attributesOf,
} from '@/editors/erd/exchange/lib/prisma-attributes';
import { isMark, Mark, sourceOf } from '@/editors/erd/exchange/lib/statements';
import { type Token, TokenKind } from '@/editors/erd/exchange/lib/tokens';

const OPTIONAL = '?';
export const UNSUPPORTED = 'Unsupported';

export interface Field {
  readonly head: readonly Token[];
  readonly name: Token;
  readonly type: string;
  readonly typeSource: string;
  readonly optional: boolean;
  readonly list: boolean;
  readonly attributes: readonly Attribute[];
}

const isDoc = ({ kind }: Token) => kind === TokenKind.Doc;
export const withoutDocs = (tokens: readonly Token[]) =>
  tokens.filter((token) => !isDoc(token));
export const docsOf = (tokens: readonly Token[]) =>
  tokens.filter(isDoc).map(({ value }) => value);

/** `이름 타입? @속성 …` 한 줄 */
export function fieldOf(head: readonly Token[], text: string): Field | null {
  const [name, type, ...rest] = head;
  if (name?.kind !== TokenKind.Word || type?.kind !== TokenKind.Word) {
    return null;
  }
  const firstAttribute = rest.findIndex((token) => isMark(token, Mark.At));
  const marks = firstAttribute === -1 ? rest : rest.slice(0, firstAttribute);
  const attributes = attributesOf(rest.slice(marks.length));
  const known = marks.every(
    (token, index) =>
      type.value === UNSUPPORTED ||
      isMark(token, OPTIONAL) ||
      isMark(token, Mark.OpenList) ||
      (index > 0 && isMark(token, Mark.CloseList)),
  );
  return attributes && known
    ? {
        head,
        name,
        type: type.value,
        typeSource: sourceOf(text, [type, ...marks]),
        optional: isMark(marks.at(-1), OPTIONAL),
        list: isMark(marks[0], Mark.OpenList),
        attributes,
      }
    : null;
}
