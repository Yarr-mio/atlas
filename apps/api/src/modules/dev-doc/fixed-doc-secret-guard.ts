import { type SecretRange, secretRanges } from '@polaris/schema';
import type * as Y from 'yjs';
import { atOp, rejectEdit } from '@/modules/dev-doc/fixed-doc-op-run.ts';

const SECRET_FOUND =
  '비밀 값으로 보이는 글이 있어 저장하지 않았습니다. 실제 키 · 비밀번호 · 토큰 대신 <YOUR_KEY> 같은 자리 표시를 쓰세요.';

/** 글과, 그 글에서 비밀로 보이는 자리 */
export interface SecretText {
  readonly text: string;
  readonly ranges: readonly SecretRange[];
}

/** 바꿀 자리를 찾는 글. 있던 비밀 값을 지울 때 일부만 적기도 한다 */
const SEARCH_TEXT_KEY = 'oldStr';
/** 앞뒤가 잘린 값을 찾는 횟수와 길이. 긴 글에서 많이 찾으면 서버가 오래 멈춘다 */
const CUT_LOOKUPS_MAX = 20;
const CUT_LENGTH_MAX = 200;

export const secretTextOf = (text: string): SecretText => ({
  text,
  ranges: secretRanges(text),
});

/** 연산 하나에 적힌 글 */
export function writtenTexts(op: object): SecretText[] {
  return Object.entries(op).flatMap(([key, value]) =>
    typeof value === 'string' && key !== SEARCH_TEXT_KEY
      ? [secretTextOf(value)]
      : [],
  );
}

interface SecretSources<Op> {
  readonly ops: readonly Op[];
  /** 문서에서 사람이 글을 적는 칸 */
  readonly textsOf: (doc: Y.Doc) => readonly SecretText[];
  /** 연산 하나에 적힌 글 */
  readonly writtenOf: (op: Op) => readonly SecretText[];
}

/** 줄바꿈 방식만 다른 글은 같은 값으로 본다 */
const withoutCr = (text: string): string => text.replaceAll('\r', '');

const secretsIn = (texts: readonly SecretText[]): Set<string> =>
  new Set(
    texts.flatMap(({ text, ranges }) =>
      ranges.map(({ index, length }) =>
        withoutCr(text.slice(index, index + length)),
      ),
    ),
  );

/** 앞뒤가 잘린 값이 texts에 있는지 찾는다. 상한을 넘으면 없다고 본다 */
function cutFinder(texts: readonly string[]): (secret: string) => boolean {
  let left = CUT_LOOKUPS_MAX;
  return (secret) => {
    if (left === 0 || secret.length > CUT_LENGTH_MAX) {
      return false;
    }
    left -= 1;
    return texts.some((text) => text.includes(secret));
  };
}

/**
 * AI가 새로 적은 비밀 값이 있으면 거절한다. 사람에게는 화면에서 경고만 한다(AC-CM-07).
 * 사람이 이미 적어 둔 값은 세지 않아 다른 수정을 막지 않는다.
 * - 연산에 적힌 글: 같은 요청에서 지워도 문서 기록과 역연산에 남는다. 글 일부만 적으면 앞뒤가 잘려
 *   있던 값도 비밀로 보이므로, 문서에 이미 있는 글이면 넘긴다
 * - 고친 문서: 연산에 나눠 적은 값도 걸린다
 */
export function rejectNewSecrets<Op extends { op: string }, T>(
  doc: Y.Doc,
  { ops, textsOf, writtenOf }: SecretSources<Op>,
  change: () => T,
): T {
  const before = textsOf(doc);
  const existing = secretsIn(before);
  const assertKnown = (
    texts: readonly SecretText[],
    isCut: (secret: string) => boolean,
  ): void => {
    const added = [...secretsIn(texts)].filter((value) => !existing.has(value));
    if (!added.every(isCut)) {
      throw rejectEdit(SECRET_FOUND);
    }
  };
  const isInText = cutFinder(before.map(({ text }) => withoutCr(text)));
  ops.forEach((op, index) => {
    atOp(op, index, () => assertKnown(writtenOf(op), isInText));
  });
  const result = change();
  assertKnown(textsOf(doc), cutFinder([...existing]));
  return result;
}
