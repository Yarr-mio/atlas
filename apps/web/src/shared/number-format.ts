const COUNT_FORMAT = new Intl.NumberFormat('ko-KR');

/** 화면에 보이는 개수(천 단위 쉼표, ko-KR) */
export const formatCount = (value: number): string =>
  COUNT_FORMAT.format(value);
