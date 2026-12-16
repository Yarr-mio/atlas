import {
  type CSSProperties,
  type RefObject,
  useLayoutEffect,
  useState,
} from 'react';
import { CANVAS_FLOW_SELECTOR } from '@/editors/canvas';
import {
  ASSET_PANEL_WIDTH,
  assetPanelSpan,
  type PanelSpan,
} from '@/editors/design-canvas/assets/lib/panel-place';

/** 에셋 창 가로 자리를 캔버스 경계 안으로 정하고(assetPanelSpan), 캔버스 크기가 바뀌면(오른쪽 패널 열림) 다시 정한다 */
export function useAssetPanelPlace(
  anchorRef: RefObject<HTMLElement | null>,
): CSSProperties {
  const [span, setSpan] = useState<PanelSpan | null>(null);
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const canvas = anchor?.closest(CANVAS_FLOW_SELECTOR);
    if (!anchor || !canvas) {
      return undefined;
    }
    const update = () =>
      setSpan(
        assetPanelSpan(
          anchor.getBoundingClientRect(),
          canvas.getBoundingClientRect(),
        ),
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [anchorRef]);
  return span ?? { right: 0, width: ASSET_PANEL_WIDTH };
}
