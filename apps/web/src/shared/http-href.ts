const HTTP = 'http:';
const HTTPS = 'https:';

/** 입력한 글을 열 수 있는 http 주소로 바꿈, 다른 프로토콜은 null */
export function httpHref(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === '') {
    return null;
  }
  try {
    const raw = trimmed.includes('://') ? trimmed : `https://${trimmed}`;
    const url = new URL(raw);
    if (url.protocol === HTTP || url.protocol === HTTPS) {
      return url.href;
    }
  } catch {
    return null;
  }
  return null;
}
