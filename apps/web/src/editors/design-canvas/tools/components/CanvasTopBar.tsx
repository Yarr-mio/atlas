import { Panel } from '@xyflow/react';
import type { ReactNode } from 'react';
import { ChevronDown, LayoutGrid, Play, Plus } from 'lucide-react';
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

/**
 * 캔버스 오른쪽 위: `프레임 추가 ⌄` · `UI 에셋`(W07-03) · `▶ 미리보기`(W07-02) · 끝에 extra(`?` 단축키 표, W06-07).
 * UI 에셋 · 미리보기는 자리만 꺼 둔다
 */
export function CanvasTopBar({
  onAddFrame,
  extra,
}: {
  onAddFrame: (preset: FramePreset) => void;
  extra?: ReactNode;
}) {
  return (
    <Panel position="top-right" className="flex items-center gap-2">
      <AddFrameMenu onAddFrame={onAddFrame} />
      <Button
        size="sm"
        variant="secondary"
        leadingIcon={<LayoutGrid />}
        disabled
      >
        UI 에셋
      </Button>
      <Button size="sm" variant="secondary" leadingIcon={<Play />} disabled>
        미리보기
      </Button>
      {extra}
    </Panel>
  );
}
