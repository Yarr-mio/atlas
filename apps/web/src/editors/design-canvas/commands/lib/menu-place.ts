import type { ScreenPoint } from '@polaris/doc-model';

/** 창 가장자리와 메뉴 사이 여백(px) */
export const MENU_VIEW_MARGIN = 8;
/** 여백은 양쪽 끝에 둔다 */
const MARGIN_SIDES = 2;

export interface MenuSize {
  readonly width: number;
  readonly height: number;
}

/** 메뉴 자리(창 왼쪽 위 기준)와 넘치면 줄일 높이 */
export interface MenuPlace {
  readonly left: number;
  readonly top: number;
  readonly maxHeight: number;
}

interface Span {
  readonly start: number;
  readonly size: number;
}

/** 한 축: 누른 점에서 펼치고, 모자라면 뒤집고, 그래도 넘치면 밀고, 창보다 크면 창 크기로 줄인다 */
function fitSpan(
  point: number,
  size: number,
  extent: number,
  margin: number,
): Span {
  const fitted = Math.min(size, extent - margin * MARGIN_SIDES);
  const end = extent - margin;
  if (point + fitted <= end) {
    return { start: point, size: fitted };
  }
  if (point - fitted >= margin) {
    return { start: point - fitted, size: fitted };
  }
  return { start: Math.max(margin, end - fitted), size: fitted };
}

/** 우클릭 메뉴를 창 안에 둔다: 세로 · 가로 모두 같은 규칙(fitSpan), 높이가 창보다 크면 메뉴 안에서 스크롤한다 */
export function placeMenu(
  point: ScreenPoint,
  size: MenuSize,
  view: MenuSize,
  margin: number = MENU_VIEW_MARGIN,
): MenuPlace {
  const x = fitSpan(point.x, size.width, view.width, margin);
  const y = fitSpan(point.y, size.height, view.height, margin);
  return { left: x.start, top: y.start, maxHeight: y.size };
}
