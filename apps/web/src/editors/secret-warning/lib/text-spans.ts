import type { ChangeDesc, Text } from '@codemirror/state';
import { secretRanges } from '@polaris/schema';

/** 글의 한 부분 */
export interface Span {
  readonly from: number;
  readonly to: number;
}

export interface SecretSpan extends Span {
  readonly id: string;
  readonly text: string;
}

export interface WatchedText {
  /** 내가 넣었고 아직 보지 않은 곳 */
  readonly pending: readonly Span[];
  readonly found: readonly SecretSpan[];
}

/** 줄이 아주 길어도 넣은 곳의 앞뒤로 이만큼만 본다 */
const CONTEXT = 1_000;

const overlaps = (a: Span, b: Span): boolean => a.from < b.to && b.from < a.to;

/** 겹치거나 붙은 부분을 하나로 */
export function joined(spans: readonly Span[]): Span[] {
  const result: Span[] = [];
  for (const span of [...spans].sort((a, b) => a.from - b.from)) {
    const last = result.at(-1);
    if (last && span.from <= last.to) {
      result[result.length - 1] = {
        from: last.from,
        to: Math.max(last.to, span.to),
      };
    } else {
      result.push(span);
    }
  }
  return result;
}

/** 변경 뒤의 자리. 지워졌거나 통째로 바뀌었으면 없다 */
export function moved<T extends Span>(span: T, changes: ChangeDesc): T[] {
  let replaced = false;
  changes.iterChangedRanges((from, to) => {
    replaced ||= from <= span.from && to >= span.to;
  });
  const from = changes.mapPos(span.from, 1);
  const to = changes.mapPos(span.to, -1);
  return replaced || from >= to ? [] : [{ ...span, from, to }];
}

/** 넣은 곳이 든 줄. 문서 전체를 훑지 않는다 */
const windowOf = (doc: Text, { from, to }: Span): Span => ({
  from: Math.max(doc.lineAt(from).from, from - CONTEXT),
  to: Math.min(doc.lineAt(to).to, to + CONTEXT),
});

/** 내가 넣은 곳에 걸친 비밀을 다시 찾는다. 고쳐 쓴 비밀은 id를 이어받는다 */
export function scanned(
  doc: Text,
  { pending, found }: WatchedText,
): SecretSpan[] {
  const isPending = (span: Span) =>
    pending.some((each) => overlaps(each, span));
  const windows = joined(pending.map((span) => windowOf(doc, span)));
  const fresh = windows.flatMap(({ from: start, to: end }) => {
    const text = doc.sliceString(start, end);
    return secretRanges(text)
      .map(({ index, length }) => ({
        from: start + index,
        to: start + index + length,
        text: text.slice(index, index + length),
      }))
      .filter(isPending)
      .map((span) => ({
        ...span,
        id:
          found.find((each) => overlaps(each, span))?.id ?? crypto.randomUUID(),
      }));
  });
  const kept = found.filter(
    (each) => !isPending(each) && !fresh.some((span) => overlaps(span, each)),
  );
  return [...kept, ...fresh].sort((a, b) => a.from - b.from);
}
