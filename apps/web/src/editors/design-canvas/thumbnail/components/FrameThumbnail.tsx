import {
  pinLabel,
  type ScreenDescriptionView,
  type ScreenNodeView,
} from '@polaris/doc-model';
import { ReactFlowProvider } from '@xyflow/react';
import { useMemo } from 'react';
import {
  PIN_GAP,
  PIN_STEP,
} from '@/editors/design-canvas/descriptions/lib/pin-place';
import { DesignCanvasContext } from '@/editors/design-canvas/hooks/design-canvas-context';
import {
  ImageUrlContext,
  useImageUrlResolver,
} from '@/editors/design-canvas/hooks/image-url-context';
import {
  childrenByParent,
  fitScale,
  PreviewLayer,
} from '@/editors/design-canvas/preview';
import {
  type ThumbnailBounds,
  thumbnailPins,
} from '@/editors/design-canvas/thumbnail/lib/thumbnail-layout';
import type { AssetTarget } from '@/shared/asset-upload';

/** 상자(카드 와이어프레임 칸)가 이미 여백을 가져 맞출 때 여백을 빼지 않는다 */
const NO_PADDING = 0;

export interface FrameThumbnailProps extends ThumbnailBounds {
  /** 레이어 순서 노드(selectScreenNodes) */
  nodes: readonly ScreenNodeView[];
  /** 그릴 최상위 프레임 */
  frame: ScreenNodeView;
  descriptions: readonly ScreenDescriptionView[];
  /** 이미지 파일을 받을 프로젝트. 없으면 이미지 자리만 */
  assets: AssetTarget | undefined;
  /** 번호 핀을 누름(SB-5) */
  onPin: (description: ScreenDescriptionView) => void;
}

/**
 * 프레임 하나의 작은 읽기 전용 그림(스토리보드 카드 와이어프레임, SB-1): 상자에 맞춰 줄이고 그림은 누를 수 없다.
 * 레이어 그림 · 배율은 화면 흐름 미리보기(preview/)와 같은 것을 쓰고, 위에 요소 디스크립션 번호 핀을 같은 자리 규칙으로
 * 올린다. 선 노드가 캔버스 배율을 읽어 빈 React Flow 저장소를 둔다
 */
export function FrameThumbnail({
  nodes,
  frame,
  descriptions,
  assets,
  onPin,
  maxWidth,
  maxHeight,
}: FrameThumbnailProps) {
  const scale = fitScale(
    frame,
    { width: maxWidth, height: maxHeight },
    NO_PADDING,
  );
  const byId = useMemo(
    () => new Map(nodes.map((node) => [node.id, node])),
    [nodes],
  );
  const childrenOf = useMemo(() => childrenByParent(nodes), [nodes]);
  const pins = thumbnailPins(nodes, descriptions, frame);
  return (
    <div
      className="relative shrink-0"
      style={{ width: frame.width * scale, height: frame.height * scale }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 origin-top-left"
        style={{ transform: `scale(${scale})` }}
      >
        <DesignCanvasContext value={byId}>
          <ImageUrlContext value={useImageUrlResolver(assets)}>
            <ReactFlowProvider>
              <PreviewLayer node={frame} childrenOf={childrenOf} root />
            </ReactFlowProvider>
          </ImageUrlContext>
        </DesignCanvasContext>
      </div>
      {pins.map((pin) => (
        <button
          key={pin.description.id}
          type="button"
          aria-label={`번호 핀 ${pinLabel(pin.number)}`}
          className="absolute flex size-5 -translate-full items-center justify-center rounded-full bg-accent text-tiny font-semibold text-text-inverse"
          style={{
            left: pin.x * scale - PIN_GAP + pin.slot * PIN_STEP,
            top: pin.y * scale - PIN_GAP,
          }}
          onClick={() => onPin(pin.description)}
        >
          {pinLabel(pin.number)}
        </button>
      ))}
    </div>
  );
}
