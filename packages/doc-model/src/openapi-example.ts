const INDENT = 2;

/** 예시 값 → 예시 칸의 글. 글은 그대로, 나머지는 들여 쓴 JSON */
export function exampleText(value: unknown): string {
  return typeof value === 'string'
    ? value
    : JSON.stringify(value, null, INDENT);
}

/** 예시 칸의 글 → 예시 값. 다시 읽었을 때 글자가 같을 때만 JSON 값으로 바꾼다 */
export function exampleValue(text: string): unknown {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value !== 'string' && exampleText(value) === text
      ? value
      : text;
  } catch {
    return text;
  }
}
