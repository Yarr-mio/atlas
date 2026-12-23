const NUL = '\0';
/** NUL만 있던 글을 대신한다. 빈 글이 되면 이름 칸의 검증이 문서 전체의 저장을 막는다 */
const REPLACEMENT = '\uFFFD';

/** Postgres는 글과 JSON의 NUL을 받지 않는다. 하나라도 남으면 그 문서가 더는 저장되지 않는다 */
export function textWithoutNul(text: string): string {
  if (!text.includes(NUL)) {
    return text;
  }
  const rest = text.replaceAll(NUL, '');
  return rest.trim() === '' ? REPLACEMENT : rest;
}

/** NUL을 뺀 글의 자리(index) → 원래 글의 자리 */
export function indexesWithoutNul(text: string): number[] {
  return Array.from(text.split(''), (char, index) =>
    char === NUL ? [] : [index],
  ).flat();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

/** JSON의 모든 글(키 포함)에서 NUL을 뺀 것 */
export function jsonWithoutNul(value: unknown): unknown {
  if (typeof value === 'string') {
    return textWithoutNul(value);
  }
  if (Array.isArray(value)) {
    return value.map(jsonWithoutNul);
  }
  return isPlainObject(value)
    ? Object.fromEntries(
        Object.entries(value).map(([key, each]) => [
          textWithoutNul(key),
          jsonWithoutNul(each),
        ]),
      )
    : value;
}
