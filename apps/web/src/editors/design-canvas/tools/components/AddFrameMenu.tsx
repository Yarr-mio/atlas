import { ChevronDown, Plus } from 'lucide-react';
import { FrameSizeItems } from '@/editors/design-canvas/tools/components/FrameSizeItems';
import type { FramePreset } from '@/editors/design-canvas/lib/frame-presets';
import { Button, type ButtonVariant, Menu } from '@/ui';

const ADD_FRAME = '프레임 추가';

/** `프레임 추가 ⌄`(CV-2): 고르면 빈 자리에 그 크기 프레임 */
export function AddFrameMenu({
  onAddFrame,
  variant = 'secondary',
}: {
  onAddFrame: (preset: FramePreset) => void;
  variant?: ButtonVariant;
}) {
  return (
    <Menu
      label="프레임 크기"
      trigger={(props) => (
        <Button size="sm" variant={variant} leadingIcon={<Plus />} {...props}>
          {ADD_FRAME}
          <ChevronDown aria-hidden className="size-3.5" />
        </Button>
      )}
    >
      <FrameSizeItems onAdd={onAddFrame} />
    </Menu>
  );
}
