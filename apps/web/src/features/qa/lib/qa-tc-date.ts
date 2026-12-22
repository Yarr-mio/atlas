const DATE_DIGITS = 8;
const YEAR_LEN = 4;
const MONTH_LEN = 2;
const DOT = '.';
const DASH = '-';

function separatorOf(value: string): string {
  if (value.includes(DOT) && !value.includes(DASH)) {
    return DOT;
  }
  return DASH;
}

/** Date 칸은 숫자만 받고 YYYY-MM-DD 또는 YYYY.MM.DD로 맞춤 */
export function qaTcDateInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, DATE_DIGITS);
  const sep = separatorOf(value);
  if (digits.length <= YEAR_LEN) {
    return digits;
  }
  if (digits.length <= YEAR_LEN + MONTH_LEN) {
    return `${digits.slice(0, YEAR_LEN)}${sep}${digits.slice(YEAR_LEN)}`;
  }
  return `${digits.slice(0, YEAR_LEN)}${sep}${digits.slice(YEAR_LEN, YEAR_LEN + MONTH_LEN)}${sep}${digits.slice(YEAR_LEN + MONTH_LEN)}`;
}
