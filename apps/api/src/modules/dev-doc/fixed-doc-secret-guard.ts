import { type SecretRange, secretRanges } from '@polaris/schema';
import type * as Y from 'yjs';
import { rejectEdit } from '@/modules/dev-doc/fixed-doc-op-run.ts';

const SECRET_FOUND =
  '비밀 값으로 보이는 글이 있어 저장하지 않았습니다. 실제 키 · 비밀번호 · 토큰 대신 <YOUR_KEY> 같은 자리 표시를 쓰세요.';

/** 글과, 그 글에서 비밀로 보이는 자리 */
export interface SecretText {
  readonly text: string;
  readonly ranges: readonly SecretRange[];
}

/** 바꿀 자리를 찾는 글. 있던 비밀 값을 지울 때 일부만 적기도 한다 */
const SEARCH_TEXT_KEY = 'oldStr';

export const secretTextOf = (text: string): SecretText => ({
  text,
  ranges: secretRanges(text),
});

/** 연산에 적힌 글 */
export function writtenTexts(ops: readonly object[]): SecretText[] {
  return ops
    .flatMap((op) => Object.entries(op))
    .flatMap(([key, value]) =>
      typeof value === 'string' && key !== SEARCH_TEXT_KEY
        ? [secretTextOf(value)]
        : [],
    );
}

interface SecretSources {
  /** 문서에서 사람이 글을 적는 칸 */
  readonly textsOf: (doc: Y.Doc) => readonly SecretText[];
  /** 이번 요청에 적힌 글 */
  readonly written: readonly SecretText[];
}

const secretsIn = (texts: readonly SecretText[]): Set<string> =>
  new Set(
    texts.flatMap(({ text, ranges }) =>
      ranges.map(({ index, length }) => text.slice(index, index + length)),
    ),
  );

/**
 * AI가 새로 적은 비밀 값이 있으면 거절한다. 사람에게는 화면에서 경고만 한다(AC-CM-07).
 * 사람이 이미 적어 둔 값은 세지 않아 다른 수정을 막지 않는다. 나눠 적어도 걸리게 문서 전체를 보고,
 * 적었다가 지운 글도 문서 기록과 역연산에 남으므로 요청에 적힌 글도 본다
 */
export function rejectNewSecrets<T>(
  doc: Y.Doc,
  { textsOf, written }: SecretSources,
  change: () => T,
): T {
  const before = secretsIn(textsOf(doc));
  const rejectNew = (texts: readonly SecretText[]): void => {
    if ([...secretsIn(texts)].some((secret) => !before.has(secret))) {
      throw rejectEdit(SECRET_FOUND);
    }
  };
  rejectNew(written);
  const result = change();
  rejectNew(textsOf(doc));
  return result;
}
