import type { ScreenClick, ScreenNodeView } from '@polaris/doc-model';
import { ReactFlowProvider } from '@xyflow/react';
import { useMemo, useRef } from 'react';
import { PreviewHotspotButton } from '@/editors/design-canvas/preview/components/PreviewHotspotButton';
import { PreviewLayer } from '@/editors/design-canvas/preview/components/PreviewLayer';
import { useFitScale } from '@/editors/design-canvas/preview/hooks/use-fit-scale';
import {
  childrenByParent,
  previewHotspots,
  previewScreenName,
} from '@/editors/design-canvas/preview/lib/preview-layers';

export interface PreviewScreenProps {
  nodes: readonly ScreenNodeView[];
  frame: ScreenNodeView;
  onClick: (click: ScreenClick) => void;
}

/**
 * 무대 가운데 카드 프레임 하나(읽기 전용 렌더, PV-1 · 2): 창에 맞춰 줄이고, 그림은 누를 수 없다.
 * 위에 클릭 동작 자리만 단추로 올린다. 선 노드가 캔버스 배율을 읽어 빈 React Flow 저장소(배율 1)를 둔다
 */
export function PreviewScreen({ nodes, frame, onClick }: PreviewScreenProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const scale = useFitScale(stageRef, frame);
  const childrenOf = useMemo(() => childrenByParent(nodes), [nodes]);
  const hotspots = useMemo(
    () => previewHotspots(nodes, frame.id),
    [nodes, frame.id],
  );
  return (
    <div
      ref={stageRef}
      className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden"
    >
      <div
        role="region"
        aria-label={previewScreenName(frame)}
        className="relative shrink-0"
        style={{ width: frame.width * scale, height: frame.height * scale }}
      >
        <div
          className="pointer-events-none absolute top-0 left-0 origin-top-left"
          style={{ transform: `scale(${scale})` }}
        >
          <ReactFlowProvider>
            <PreviewLayer node={frame} childrenOf={childrenOf} root />
          </ReactFlowProvider>
        </div>
        {hotspots.map((hotspot) => (
          <PreviewHotspotButton
            key={hotspot.node.id}
            hotspot={hotspot}
            scale={scale}
            onClick={() => onClick(hotspot.click)}
          />
        ))}
      </div>
    </div>
  );
}
