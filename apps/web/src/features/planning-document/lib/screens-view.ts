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
  /** 항목 바로 열기(0절 주소 · C-6 · TR-2): 문서를 열며 고를 항목 id */
  anchor?: string;
  /** 버전 목록(C13) 바로 열기: 받은함 승인 항목(C17)에서 온다 */
  versions?: true;
  /** 댓글 대화 바로 열기(CM-6 · 0절 주소): 댓글 링크 · 받은함 멘션 항목에서 온다 */
  thread?: string;
}

function isScreensView(value: unknown): value is ScreensView {
  return SCREENS_VIEWS.some((view) => view === value);
}

function textParam(search: Record<string, unknown>, key: string) {
  const value = search[key];
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/** /…/planning/screens?view=canvas&spec=<노드 id> · /…/planning/prd?anchor=<항목 id>. 모르는 값은 기본 보기, 빈 값은 뺀다 */
export function parsePlanningSearch(
  search: Record<string, unknown>,
): PlanningSearch {
  const view = search['view'];
  const spec = textParam(search, 'spec');
  const anchor = textParam(search, 'anchor');
  const thread = textParam(search, 'thread');
  return {
    ...(isScreensView(view) && view !== ScreensView.Storyboard ? { view } : {}),
    ...(spec ? { spec } : {}),
    ...(anchor ? { anchor } : {}),
    ...(search['versions'] === true ? { versions: true } : {}),
    ...(thread ? { thread } : {}),
  };
}

/** 그 노드의 연결 명세를 펼친 디자인 캔버스 주소 search(SP-11). 흐름 단계 `화면 열기`가 화면 연결(W08)과 함께 쓴다 */
export function linkedSpecSearch(nodeId: string): PlanningSearch {
  return { view: ScreensView.Canvas, spec: nodeId };
}
