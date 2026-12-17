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
  /** 화면 설계 디자인 캔버스에서 고르고 연결 명세를 펼칠 노드(SP-11, 흐름 단계에서 열기) */
  spec?: string;
  /** 문서에서 고를 항목 키(⌘K 검색 결과, W08-02). 편집기가 읽는 길은 연결 따라가기(W08-01)가 붙인다 */
  item?: string;
}

function isScreensView(value: unknown): value is ScreensView {
  return SCREENS_VIEWS.some((view) => view === value);
}

/** /…/planning/screens?view=canvas&spec=<노드 id>, /…/planning/<종류>?item=<항목 키>. 모르는 값은 기본 보기, 빈 spec · item은 뺀다 */
export function parsePlanningSearch(
  search: Record<string, unknown>,
): PlanningSearch {
  const view = search['view'];
  const spec = search['spec'];
  const item = search['item'];
  return {
    ...(isScreensView(view) && view !== ScreensView.Storyboard ? { view } : {}),
    ...(typeof spec === 'string' && spec !== '' ? { spec } : {}),
    ...(typeof item === 'string' && item !== '' ? { item } : {}),
  };
}

/** 그 노드의 연결 명세를 펼친 디자인 캔버스 주소 search(SP-11). 흐름 단계 `화면 열기`가 화면 연결(W08)과 함께 쓴다 */
export function linkedSpecSearch(nodeId: string): PlanningSearch {
  return { view: ScreensView.Canvas, spec: nodeId };
}
