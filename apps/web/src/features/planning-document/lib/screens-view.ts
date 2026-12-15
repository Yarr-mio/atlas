/** 화면 설계 보기(C-3 · 0절 주소 `?view=`). 기본은 스토리보드 */
export const ScreensView = {
  Storyboard: 'storyboard',
  Canvas: 'canvas',
} as const;
export type ScreensView = (typeof ScreensView)[keyof typeof ScreensView];

export const SCREENS_VIEWS: readonly ScreensView[] = Object.values(ScreensView);

export const SCREENS_VIEW_LABEL: Readonly<Record<ScreensView, string>> = {
  storyboard: '스토리보드',
  canvas: '디자인 캔버스',
};

export interface PlanningSearch {
  /** 화면 설계만 읽는다. 기본 보기면 주소에서 뺀다 */
  view?: ScreensView;
}

function isScreensView(value: unknown): value is ScreensView {
  return SCREENS_VIEWS.some((view) => view === value);
}

/** /…/planning/screens?view=canvas. 모르는 값은 기본 보기 */
export function parsePlanningSearch(
  search: Record<string, unknown>,
): PlanningSearch {
  const view = search['view'];
  return isScreensView(view) && view !== ScreensView.Storyboard ? { view } : {};
}
