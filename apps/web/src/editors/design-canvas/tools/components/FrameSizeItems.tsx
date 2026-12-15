import { MenuItem } from '@/ui';
import { frameSizeText } from '@/editors/design-canvas/tools/lib/design-tools';
import {
  FRAME_PRESETS,
  type FramePreset,
} from '@/editors/design-canvas/lib/frame-presets';

/** 프레임 크기 목록(CV-2 · CV+1). 도구 모음 프레임 도구와 `프레임 추가 ⌄`가 함께 쓴다 */
export function FrameSizeItems({
  onAdd,
}: {
  onAdd: (preset: FramePreset) => void;
}) {
  return (
    <>
      <p className="px-2 py-1 text-caption text-text-tertiary">프레임 추가</p>
      {FRAME_PRESETS.map((preset) => (
        <MenuItem key={preset.label} onSelect={() => onAdd(preset)}>
          {frameSizeText(preset)}
        </MenuItem>
      ))}
    </>
  );
}
