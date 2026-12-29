import type { FitViewOptions, ViewportStore } from '@xyflow/react';

/** 이 배율 아래에서는 노드 내용 대신 단순 상자를 그린다(LOD). 글자가 읽히지 않는 배율이다 */
export const LOD_ZOOM = 0.4;

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 2;

/** 전체 보기는 작은 문서를 100%보다 키우지 않는다 */
export const FIT_MAX_ZOOM = 1;

/** 화면 둘레 여백(px). 아래는 도구 모음 · 확대 조절(가장자리 16 + 높이 약 50) 위로 띄운다 */
export const VIEW_MARGIN = { top: 40, x: 40, bottom: 80 } as const;

export type ViewMargin = typeof VIEW_MARGIN;

/** 전체 보기 · 노드 보여 주기의 둘레 여백. 숫자는 px로 읽히므로(0.1 → 0) 단위를 붙인다 */
export const FIT_VIEW_PADDING: NonNullable<FitViewOptions['padding']> = {
  top: `${VIEW_MARGIN.top}px`,
  x: `${VIEW_MARGIN.x}px`,
  bottom: `${VIEW_MARGIN.bottom}px`,
};

export const FIT_VIEW_OPTIONS: FitViewOptions = {
  padding: FIT_VIEW_PADDING,
  maxZoom: FIT_MAX_ZOOM,
};

/** 위에 떠 있는 막대(확대 조절 · 오른쪽 위 단추)가 차지하는 높이(px): 가장자리 16 + 막대 40 */
export const TOP_BAR_INSET = 56;

/** 위 막대가 있는 캔버스의 전체 보기: 위 여백에 막대 높이를 더해 프레임 이름표가 막대 아래로 보인다 */
export const TOP_BAR_FIT_VIEW_OPTIONS: FitViewOptions = {
  ...FIT_VIEW_OPTIONS,
  padding: {
    ...FIT_VIEW_PADDING,
    top: `${VIEW_MARGIN.top + TOP_BAR_INSET}px`,
  },
};

export const CANVAS_ZOOM_VARIABLE = '--canvas-zoom';

export const PLANNING_CANVAS_CLASS = 'planning-canvas';

/** React Flow 캔버스 바탕 요소(떠 있는 막대 포함) */
export const CANVAS_FLOW_SELECTOR = '.react-flow';

/** 한 번도 재지 않은 노드(처음부터 축소 배율로 연 문서)의 단순 상자 크기 */
export const LOD_FALLBACK_SIZE = { width: 320, height: 160 } as const;

/** 편집기가 노드 안에서 끌기를 시작할 곳(예: 표 제목, POL-3)에 붙이는 클래스 */
export const CANVAS_DRAG_HANDLE_CLASS = 'canvas-drag-handle';

export const CANVAS_NODE_TYPE = 'canvas';
export const CANVAS_EDGE_TYPE = 'canvas';
/** 사용자 흐름 선: 직각 · 부드러운 선(CanvasStepEdge) */
export const CANVAS_STEP_EDGE_TYPE = 'canvas-step';

/** ↗ 이동(POL-9): 그 노드를 보여 주는 시간(ms) */
export const FOCUS_DURATION_MS = 300;

export const PERCENT = 100;

/** 페이지가 하나뿐인 캔버스(IA · 정책 정의표 · 화면 설계)의 pointerPage */
export const SINGLE_CANVAS_PAGE = 'document';

const ZOOM_INDEX = 2;

/** 지금 배율. transform = [x, y, zoom] */
export const selectZoom = (state: ViewportStore): number =>
  state.transform[ZOOM_INDEX];

/** 노드 내용을 생략하고 단순 상자로 그리는 배율인지 */
export const isBelowLod = (state: ViewportStore): boolean =>
  selectZoom(state) < LOD_ZOOM;
