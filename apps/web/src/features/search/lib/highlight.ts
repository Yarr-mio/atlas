export interface TextPart {
  text: string;
  match: boolean;
}

/** 글을 검색어와 일치한 조각 · 아닌 조각으로 나눈다(대소문자 무시). 일치 조각은 굵게 그린다(Command/Item) */
export function highlightParts(text: string, query: string): TextPart[] {
  const needle = query.trim().toLocaleLowerCase();
  if (needle === '') {
    return [{ text, match: false }];
  }
  const haystack = text.toLocaleLowerCase();
  const parts: TextPart[] = [];
  let start = 0;
  let found = haystack.indexOf(needle, start);
  while (found !== -1) {
    if (found > start) {
      parts.push({ text: text.slice(start, found), match: false });
    }
    parts.push({ text: text.slice(found, found + needle.length), match: true });
    start = found + needle.length;
    found = haystack.indexOf(needle, start);
  }
  if (start < text.length) {
    parts.push({ text: text.slice(start), match: false });
  }
  return parts;
}
