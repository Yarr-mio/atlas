import { Panel } from '@xyflow/react';
import type { ReactNode } from 'react';

/** 확대 조절 등 다른 떠 있는 막대(React Flow 패널 5)보다 위: 여기서 여는 창(UI 에셋)이 가리지 않는다 */
const TOP_BAR_LAYER = { zIndex: 'var(--z-index-canvas-top-bar)' } as const;

/**
 * 캔버스 오른쪽 위: assets(`UI 에셋`, W07-03) · 뒤에 extra(`▶ 미리보기` W07-02 · `?` 단축키 표 W06-07).
 * 프레임 추가는 도구 모음 프레임 도구와 빈 캔버스 단추로만 한다(W06 결정 7)
 */
export function CanvasTopBar({
  assets,
  extra,
}: {
  assets?: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <Panel
      position="top-right"
      className="flex items-center gap-2"
      style={TOP_BAR_LAYER}
    >
      {assets}
      {extra}
    </Panel>
  );
}
