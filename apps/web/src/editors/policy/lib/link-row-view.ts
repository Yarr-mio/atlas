import {
  type CanvasBox,
  type CanvasPoint,
  type CanvasSize,
  type CanvasViewport,
  centerIfHidden,
  LOD_ZOOM,
  VIEW_MARGIN,
} from '@/editors/canvas';
import { HALF } from '@/shared/geometry';

/** 연결 패널을 연 행이 놓인 자리(캔버스 좌표): 표 카드 · 그 행의 `#` 칸 · 표 위 선택 막대(떠 있을 때) */
export interface LinkRowLayout {
  readonly card: CanvasBox;
  readonly row: CanvasBox;
  readonly bar: CanvasBox | null;
}

/** 축소 배율(LOD)이라 행을 그리지 않을 때 표로 가며 쓰는 배율(100%) */
const READABLE_ZOOM = 1;

const bottomOf = (box: CanvasBox): number => box.y + box.height;

/**
 * 그 행의 `#` 칸이 여백 안에 보이면 null. 아니면 배율은 그대로 두고 표 이름 · 선택 막대부터 그 행까지,
 * 표 왼쪽부터 보이는 폭만큼을 보여 주는 화면. 행이 표 머리에서 멀면 행을 남기고 머리를 잘라 낸다
 */
export function linkRowViewport(
  { card, row, bar }: LinkRowLayout,
  viewport: CanvasViewport,
  size: CanvasSize,
): CanvasViewport | null {
  if (centerIfHidden(row, viewport, size, VIEW_MARGIN) === null) {
    return null;
  }
  const { zoom } = viewport;
  const fitWidth = (size.width - VIEW_MARGIN.x * HALF) / zoom;
  const fitHeight = (size.height - VIEW_MARGIN.top - VIEW_MARGIN.bottom) / zoom;
  const rowBottom = bottomOf(row);
  const head = Math.min(card.y, bar?.y ?? card.y);
  const top = Math.max(head, rowBottom - fitHeight);
  const shown: CanvasBox = {
    x: card.x,
    y: top,
    width: Math.min(card.width, fitWidth),
    height: rowBottom - top,
  };
  return centerIfHidden(shown, viewport, size, VIEW_MARGIN);
}

/**
 * 행을 아직 그리지 않았을 때(화면 밖 · 축소 배율) 먼저 갈 화면: 표 왼쪽 위를 위 · 왼쪽 여백에 둔다.
 * 축소 배율이면 100%로 키워 행이 그려지게 한다
 */
export function tableCornerViewport(
  corner: CanvasPoint,
  viewport: CanvasViewport,
): CanvasViewport {
  const zoom = viewport.zoom < LOD_ZOOM ? READABLE_ZOOM : viewport.zoom;
  return {
    x: VIEW_MARGIN.x - corner.x * zoom,
    y: VIEW_MARGIN.top - corner.y * zoom,
    zoom,
  };
}
