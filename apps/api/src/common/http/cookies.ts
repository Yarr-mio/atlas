const PAIR_SEPARATOR = ';';
const VALUE_SEPARATOR = '=';

/** Cookie 헤더에서 이름으로 값을 찾는다. 값은 URL 디코딩한다 */
export function readCookie(
  header: string | undefined,
  name: string,
): string | null {
  if (!header) {
    return null;
  }
  for (const pair of header.split(PAIR_SEPARATOR)) {
    const index = pair.indexOf(VALUE_SEPARATOR);
    if (index > 0 && pair.slice(0, index).trim() === name) {
      return safeDecode(pair.slice(index + 1).trim());
    }
  }
  return null;
}

function safeDecode(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}
