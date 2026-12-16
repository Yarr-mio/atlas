/** 두 화면 상자가 겹치는지(맞닿기만 하면 겹치지 않음) */
export const overlaps = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
