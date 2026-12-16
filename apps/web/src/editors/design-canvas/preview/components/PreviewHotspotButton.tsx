import { SCREEN_NODE_LABEL } from '@polaris/doc-model';
import { MousePointer2 } from 'lucide-react';
import type { PreviewHotspot } from '@/editors/design-canvas/preview/lib/preview-layers';
import { cx } from '@/ui';
import { FOCUS_RING_INVERSE } from '@/ui/focus';

export interface PreviewHotspotButtonProps {
  hotspot: PreviewHotspot;
  /** 화면 배율: 상자를 무대 px로 바꾼다 */
  scale: number;
  onClick: () => void;
}

/**
 * 클릭 동작이 있는 요소(PV-2): 파란 테두리 + "클릭 → 이동할 화면" 알약. 누르면 그 동작을 따른다.
 * Atlas 파랑은 미리보기 도구의 표시라 사용자 서비스 그림과 섞이지 않는다(C18)
 */
export function PreviewHotspotButton({
  hotspot,
  scale,
  onClick,
}: PreviewHotspotButtonProps) {
  const { node } = hotspot;
  const pill = `클릭 → ${hotspot.destination}`;
  return (
    <button
      type="button"
      aria-label={`${node.name || SCREEN_NODE_LABEL[node.type]} · ${pill}`}
      onClick={onClick}
      style={{
        left: hotspot.x * scale,
        top: hotspot.y * scale,
        width: hotspot.width * scale,
        height: hotspot.height * scale,
      }}
      className={cx(
        'absolute rounded-sm border-2 border-border-accent',
        FOCUS_RING_INVERSE,
      )}
    >
      <span
        aria-hidden
        className="absolute top-1/2 left-full ml-2 flex -translate-y-1/2 items-center gap-1 rounded-sm bg-accent px-1.5 py-0.5 text-caption whitespace-nowrap text-text-inverse [&_svg]:size-3.5"
      >
        <MousePointer2 />
        {pill}
      </span>
    </button>
  );
}
