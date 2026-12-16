/** 에셋 창 폭(px) */
export const ASSET_PANEL_WIDTH = 320;
/** 캔버스 가장자리와 에셋 창 사이 여백(px). 떠 있는 막대의 가장자리 여백과 같다 */
export const ASSET_PANEL_MARGIN = 16;

/** 가로 범위(화면 좌표) */
export interface HorizontalBounds {
  readonly left: number;
  readonly right: number;
}

/** 에셋 창 가로 자리: left는 단추 상자 왼쪽 기준 */
export interface PanelSpan {
  readonly left: number;
  readonly width: number;
}

/**
 * 에셋 창을 캔버스 안에 둔다: 단추 오른쪽 끝에 맞추되, 왼쪽이 캔버스 왼쪽 + 여백을 넘으면 거기에 붙이고,
 * 그래도 오른쪽이 넘치면 폭을 줄인다
 */
export function assetPanelSpan(
  anchor: HorizontalBounds,
  canvas: HorizontalBounds,
  width: number = ASSET_PANEL_WIDTH,
  margin: number = ASSET_PANEL_MARGIN,
): PanelSpan {
  const left = Math.max(anchor.right - width, canvas.left + margin);
  return {
    left: left - anchor.left,
    width: Math.min(width, canvas.right - margin - left),
  };
}
