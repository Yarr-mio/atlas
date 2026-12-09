/** 디스코드 메시지 content 최대 길이 */
export const DISCORD_MESSAGE_LIMIT = 2000;

const SEPARATORS = ['\n\n', '\n'];
const HIGH_SURROGATE = /[\uD800-\uDBFF]$/;

function hardCut(text: string, limit: number): string[] {
  const pieces: string[] = [];
  let rest = text;
  while (rest.length > limit) {
    let piece = rest.slice(0, limit);
    if (HIGH_SURROGATE.test(piece)) {
      piece = piece.slice(0, -1);
    }
    pieces.push(piece);
    rest = rest.slice(piece.length);
  }
  return rest.length > 0 ? [...pieces, rest] : pieces;
}

function pack(text: string, limit: number, depth: number): string[] {
  const separator = SEPARATORS[depth];
  if (separator === undefined) {
    return hardCut(text, limit);
  }
  const chunks: string[] = [];
  let current = '';
  for (const unit of text.split(separator)) {
    const candidate = current === '' ? unit : current + separator + unit;
    if (candidate.length <= limit) {
      current = candidate;
      continue;
    }
    if (current !== '') {
      chunks.push(current);
    }
    if (unit.length <= limit) {
      current = unit;
      continue;
    }
    const pieces = pack(unit, limit, depth + 1);
    current = pieces.pop() ?? '';
    chunks.push(...pieces);
  }
  return current === '' ? chunks : [...chunks, current];
}

/** 문단(빈 줄) 단위로 limit 이하 조각으로 묶는다. 한 문단이 limit을 넘으면 줄, 그래도 넘으면 글자 단위로 자른다. */
export function splitMessage(
  text: string,
  limit: number = DISCORD_MESSAGE_LIMIT,
): string[] {
  return pack(text.trim().replace(/\n{3,}/g, '\n\n'), limit, 0).filter(
    (chunk) => chunk.trim() !== '',
  );
}
