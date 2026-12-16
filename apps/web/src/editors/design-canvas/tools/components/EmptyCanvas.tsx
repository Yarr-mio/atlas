import { Frame } from 'lucide-react';
import { AddFrameMenu } from '@/editors/design-canvas/tools/components/AddFrameMenu';
import type { FramePreset } from '@/editors/design-canvas/lib/frame-presets';

/** 빈 디자인 캔버스(CV-E · C25-1): 가운데 안내와 `프레임 추가 ⌄`. 도구 모음은 그대로 */
export function EmptyCanvas({
  onAddFrame,
}: {
  onAddFrame: (preset: FramePreset) => void;
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-canvas-hint flex items-center justify-center">
      <div className="pointer-events-auto flex w-100 flex-col items-center gap-2 rounded-card border border-dashed border-border-strong bg-surface/60 px-8 py-8 text-center">
        <span className="flex size-10 items-center justify-center rounded-control bg-accent-subtle-hover text-icon-accent [&_svg]:size-5">
          <Frame aria-hidden />
        </span>
        <h2 className="text-body font-bold text-text">
          아직 프레임이 없습니다
        </h2>
        <p className="text-body-sm text-text-secondary">
          프레임을 추가하면 스토리보드에 화면 카드가 생깁니다
        </p>
        <AddFrameMenu onAddFrame={onAddFrame} variant="primary" />
      </div>
    </div>
  );
}
