/** 프레임 크기 목록(CV-2 · CV+1). 프레임 추가 메뉴(tools/) · 프레임 속성 크기 칸(panel/)이 함께 쓴다 */
export const FRAME_PRESETS = [
  { value: 'mobile_s', label: '모바일 S', width: 360, height: 800 },
  { value: 'mobile', label: '모바일', width: 390, height: 844 },
  { value: 'tablet', label: '태블릿', width: 768, height: 1024 },
  { value: 'desktop', label: '데스크톱', width: 1440, height: 900 },
] as const;

export type FramePreset = (typeof FRAME_PRESETS)[number];

/** 목록에 없는 크기 */
export const CUSTOM_SIZE = 'custom';

export type FrameSizeChoice = FramePreset['value'] | typeof CUSTOM_SIZE;

export const sizeText = (width: number, height: number) =>
  `${width} × ${height}`;

/** 크기가 맞는 목록 항목. 없으면 직접 */
export function frameSizeChoice(
  width: number,
  height: number,
): FrameSizeChoice {
  return (
    FRAME_PRESETS.find(
      (preset) => preset.width === width && preset.height === height,
    )?.value ?? CUSTOM_SIZE
  );
}
