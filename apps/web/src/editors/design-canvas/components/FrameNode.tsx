import type { ScreenNodeView } from '@polaris/doc-model';
import { CANVAS_DRAG_HANDLE_CLASS } from '@/editors/canvas';
import { boxStyle, nodeOpacity } from '@/editors/design-canvas/lib/node-style';
import { FRAME_LABEL_ATTRIBUTE } from '@/editors/design-canvas/selection';
import { Badge, cx } from '@/ui';

const START_LABEL = '시작';

/** 프레임 이름표: 화면 ID · 이름, 시작 화면이면 `시작` 표시(C05). 누르면 화면 프레임을 고른다 */
function FrameLabel({ frame }: { frame: ScreenNodeView }) {
  return (
    <div
      {...{ [FRAME_LABEL_ATTRIBUTE]: '' }}
      className="absolute bottom-full left-0 mb-1 flex items-center gap-1 whitespace-nowrap text-caption text-text-secondary"
    >
      {frame.start && <Badge tone="info">{START_LABEL}</Badge>}
      {frame.screenId && <span>{frame.screenId}</span>}
      <span>{frame.name}</span>
    </div>
  );
}

/** 프레임: 흰 화면 상자. 자식은 공통 캔버스가 이 상자 밖에서 잘라 그린다 */
export function FrameNode({ frame }: { frame: ScreenNodeView }) {
  return (
    <div
      role="group"
      aria-label={frame.name}
      data-screen-node={frame.type}
      style={{
        width: frame.width,
        height: frame.height,
        ...nodeOpacity(frame.design),
        ...boxStyle(frame.design),
      }}
      className={cx(
        CANVAS_DRAG_HANDLE_CLASS,
        'relative border border-border bg-surface',
      )}
    >
      <FrameLabel frame={frame} />
    </div>
  );
}
