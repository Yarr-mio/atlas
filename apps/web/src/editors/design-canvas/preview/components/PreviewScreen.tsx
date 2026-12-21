import type {
  ScreenClick,
  ScreenDescriptionView,
  ScreenNodeView,
} from '@polaris/doc-model';
import { ReactFlowProvider } from '@xyflow/react';
import { useMemo, useRef } from 'react';
import { screenTitle } from '@/editors/design-canvas/lib/node-title';
import { PreviewHotspotButton } from '@/editors/design-canvas/preview/components/PreviewHotspotButton';
import { PreviewCommentLayer } from '@/editors/design-canvas/preview/components/PreviewCommentLayer';
import { PreviewPins } from '@/editors/design-canvas/preview/components/PreviewPins';
import { useFitScale } from '@/editors/design-canvas/preview/hooks/use-fit-scale';
import { previewHotspots } from '@/editors/design-canvas/preview/lib/preview-layers';
import {
  childrenByParent,
  StaticLayer,
} from '@/editors/design-canvas/static-layer';

export interface PreviewScreenProps {
  nodes: readonly ScreenNodeView[];
  frame: ScreenNodeView;
  descriptions: readonly ScreenDescriptionView[];
  onClick: (click: ScreenClick) => void;
  /** 위쪽 바 `댓글`이 켜져 있다(PV-4) */
  commenting: boolean;
  onCommentPicked: () => void;
}

/**
 * 무대 가운데 카드 프레임 하나(읽기 전용 렌더, PV-1 · 2): 창에 맞춰 줄이고, 그림은 누를 수 없다.
 * 위에 클릭 동작 자리를 단추로, 요소 디스크립션 번호 핀(PV-4)을 읽기 전용으로 올린다. 선 노드가 캔버스 배율을 읽어 빈 React Flow 저장소(배율 1)를 둔다
 */
export function PreviewScreen({
  nodes,
  frame,
  descriptions,
  onClick,
  commenting,
  onCommentPicked,
}: PreviewScreenProps) {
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
        aria-label={screenTitle(frame)}
        className="relative shrink-0"
        style={{ width: frame.width * scale, height: frame.height * scale }}
      >
        <div
          className="pointer-events-none absolute top-0 left-0 origin-top-left"
          style={{ transform: `scale(${scale})` }}
        >
          <ReactFlowProvider>
            <StaticLayer node={frame} childrenOf={childrenOf} root />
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
        <PreviewPins
          nodes={nodes}
          frame={frame}
          descriptions={descriptions}
          scale={scale}
        />
        <PreviewCommentLayer
          nodes={nodes}
          frame={frame}
          scale={scale}
          commenting={commenting}
          onPicked={onCommentPicked}
        />
      </div>
    </div>
  );
}
