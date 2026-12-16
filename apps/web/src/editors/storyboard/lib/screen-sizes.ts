import {
  FRAME_PRESETS,
  type FramePreset,
  sizeText,
} from '@/editors/design-canvas';
import type { SelectOption } from '@/ui';

/** 화면 추가 창 기본 크기: 모바일 390×844(SB-7) */
export const DEFAULT_SCREEN_SIZE: FramePreset['value'] = 'mobile';

export const SCREEN_SIZE_OPTIONS: readonly SelectOption<
  FramePreset['value']
>[] = FRAME_PRESETS.map((preset) => ({
  value: preset.value,
  label: `${preset.label} · ${sizeText(preset.width, preset.height)}`,
}));

/** 크기 칸 아래 안내: 고를 수 있는 크기 전부, 기본에 "(기본)" */
export const SCREEN_SIZE_HELP = FRAME_PRESETS.map(
  (preset) =>
    `${preset.label} ${sizeText(preset.width, preset.height)}${
      preset.value === DEFAULT_SCREEN_SIZE ? '(기본)' : ''
    }`,
).join(' · ');

export function screenSize(value: FramePreset['value']): FramePreset {
  return (
    FRAME_PRESETS.find((preset) => preset.value === value) ?? FRAME_PRESETS[0]
  );
}
