const NOT_DIGIT = /\D/g;
const SLOT = '0';

export function digitsOf(text: string): string {
  return text.replace(NOT_DIGIT, '');
}

/** 숫자를 형식의 0 자리에 채움, 구분 글자는 다음 숫자가 있을 때만 넣음 */
export function fillDigits(digits: string, mask: string): string {
  let filled = '';
  let used = 0;
  for (const char of mask) {
    if (used === digits.length) {
      break;
    }
    if (char === SLOT) {
      filled += digits[used] ?? '';
      used += 1;
    } else {
      filled += char;
    }
  }
  return filled;
}

/** count번째 숫자 바로 뒤 자리, 숫자를 넣은 뒤 커서를 둘 곳 */
export function afterDigits(text: string, count: number): number {
  let seen = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (seen === count) {
      return index;
    }
    if (digitsOf(text[index] ?? '') !== '') {
      seen += 1;
    }
  }
  return text.length;
}
