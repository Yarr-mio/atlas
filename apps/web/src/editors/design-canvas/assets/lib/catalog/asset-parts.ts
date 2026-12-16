import type { UiAssetPart } from '@/editors/design-canvas/assets/lib/ui-asset-types';

/** 선을 없앤 칸(채운 모양만) */
export const NO_STROKE = { strokeWidth: 0 } as const;
export const BOLD = 600;
export const MEDIUM = 500;
export const CAPTION = 12;
export const SMALL = 13;
export const TITLE = 16;
export const HEADING = 18;

/** 텍스트 레이어 */
export const label = (
  name: string,
  text: string,
  box: Pick<UiAssetPart, 'x' | 'y' | 'width' | 'height'>,
  design: UiAssetPart['design'] = {},
): UiAssetPart => ({ type: 'text', name, text, ...box, design });

/** 가로 구분선(옅은 회색 1px) */
export const divider = (
  name: string,
  { y, width }: { y: number; width: number },
): UiAssetPart => ({
  type: 'line',
  name,
  x: 0,
  y,
  width,
  height: 0,
  points: [
    { x: 0, y: 0 },
    { x: width, y: 0 },
  ],
  design: { strokeColor: 'border', strokeWidth: 1 },
});
