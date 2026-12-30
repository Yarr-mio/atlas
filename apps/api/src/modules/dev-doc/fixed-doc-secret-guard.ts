import type { SecretRange } from '@polaris/schema';
import type * as Y from 'yjs';
import { rejectEdit } from '@/modules/dev-doc/fixed-doc-op-run.ts';

const SECRET_FOUND =
  '비밀 값으로 보이는 글이 있어 저장하지 않았습니다. 실제 키 · 비밀번호 · 토큰 대신 <YOUR_KEY> 같은 자리 표시를 쓰세요.';

/** 글과, 그 글에서 비밀로 보이는 자리 */
export interface SecretText {
  readonly text: string;
  readonly ranges: readonly SecretRange[];
}

const secretsIn = (texts: readonly SecretText[]): Set<string> =>
  new Set(
    texts.flatMap(({ text, ranges }) =>
      ranges.map(({ index, length }) => text.slice(index, index + length)),
    ),
  );

/**
 * AI가 새로 적은 비밀 값이 있으면 거절한다. 사람에게는 화면에서 경고만 한다(AC-CM-07).
 * 사람이 이미 적어 둔 값은 세지 않아 다른 수정을 막지 않는다. 나눠 적어도 걸리게 연산이 아니라 문서 전체를 본다
 */
export function rejectNewSecrets<T>(
  doc: Y.Doc,
  textsOf: (doc: Y.Doc) => readonly SecretText[],
  change: () => T,
): T {
  const before = secretsIn(textsOf(doc));
  const result = change();
  if ([...secretsIn(textsOf(doc))].some((secret) => !before.has(secret))) {
    throw rejectEdit(SECRET_FOUND);
  }
  return result;
}
