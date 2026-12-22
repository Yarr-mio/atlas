import type {
  QaTcMentionRange,
  QaTcMentionView,
} from '@/features/qa/lib/qa-tc-mention';

function score(table: Uint16Array, index: number): number {
  return table[index] ?? 0;
}

function fillRow(
  table: Uint16Array,
  text: { before: string; after: string },
  i: number,
) {
  const cols = text.after.length + 1;
  for (let j = text.after.length - 1; j >= 0; j -= 1) {
    table[i * cols + j] =
      text.before[i] === text.after[j]
        ? score(table, (i + 1) * cols + j + 1) + 1
        : Math.max(
            score(table, (i + 1) * cols + j),
            score(table, i * cols + j + 1),
          );
  }
}

function tracePositions(
  table: Uint16Array,
  text: { before: string; after: string },
  offset: number,
): Map<number, number> {
  const positions = new Map<number, number>();
  const cols = text.after.length + 1;
  let i = 0;
  let j = 0;
  while (i < text.before.length && j < text.after.length) {
    if (text.before[i] === text.after[j]) {
      positions.set(i + offset, j + offset);
      i += 1;
      j += 1;
    } else if (
      score(table, (i + 1) * cols + j) >= score(table, i * cols + j + 1)
    ) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return positions;
}

/** 이전 글과 다음 글의 최장 공통 부분 수열로 이전 위치별 다음 위치 계산 */
function alignedPositions(
  before: string,
  after: string,
  offset: number,
): Map<number, number> {
  const table = new Uint16Array((before.length + 1) * (after.length + 1));
  const text = { before, after };
  for (let i = before.length - 1; i >= 0; i -= 1) {
    fillRow(table, text, i);
  }
  return tracePositions(table, text, offset);
}

/** 바뀐 구간의 공통 글자에 맞춰 멘션 위치 유지 */
export function realignMentions(
  previous: QaTcMentionView,
  nextText: string,
  start: number,
  end: number,
): QaTcMentionRange[] {
  const suffix = previous.text.length - end;
  const positions = alignedPositions(
    previous.text.slice(start, end),
    nextText.slice(start, nextText.length - suffix),
    start,
  );
  const delta = nextText.length - previous.text.length;
  const mapped = (index: number) => {
    if (index < start) {
      return index;
    }
    return index >= end ? index + delta : positions.get(index);
  };
  return previous.mentions.flatMap((mention) => {
    const indexes = Array.from(
      { length: mention.end - mention.start },
      (_, offset) => mapped(mention.start + offset),
    );
    const first = indexes[0];
    const contiguous = indexes.every(
      (index, offset) =>
        index !== undefined && first !== undefined && index === first + offset,
    );
    if (!contiguous || first === undefined) {
      return [];
    }
    return [{ ...mention, start: first, end: first + indexes.length }];
  });
}
