import { type RefObject, useEffect, useRef } from 'react';
import { CANVAS_FLOW_SELECTOR, type CanvasView } from '@/editors/canvas';
import type { InsertUiAsset } from '@/editors/design-canvas/assets/hooks/use-ui-asset-insert';
import { UI_ASSETS } from '@/editors/design-canvas/assets/lib/ui-assets';

/** 에셋 카드를 끌 때 dataTransfer에 담는 종류(값 = 에셋 id) */
export const UI_ASSET_DRAG_TYPE = 'application/x-polaris-ui-asset';

const isAssetDrag = (event: DragEvent) =>
  event.dataTransfer?.types.includes(UI_ASSET_DRAG_TYPE) === true;

const isOverCanvas = (event: DragEvent) =>
  event.target instanceof Element &&
  event.target.closest(CANVAS_FLOW_SELECTOR) !== null;

export interface UiAssetDropInput {
  scope: RefObject<HTMLElement | null>;
  viewRef: RefObject<CanvasView | null>;
  insert: InsertUiAsset;
}

/** 에셋 카드를 캔버스에 끌어 놓으면 놓은 자리가 에셋 가운데가 되게 넣는다(CV-3 · CV+4). 레이어 열 등 캔버스 밖은 받지 않는다 */
export function useUiAssetDrop({ scope, viewRef, insert }: UiAssetDropInput) {
  const latest = useRef(insert);
  useEffect(() => {
    latest.current = insert;
  }, [insert]);
  useEffect(() => {
    const element = scope.current;
    if (!element) {
      return undefined;
    }
    const onDragOver = (event: DragEvent) => {
      if (isAssetDrag(event) && isOverCanvas(event) && event.dataTransfer) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
      }
    };
    const onDrop = (event: DragEvent) => {
      const id = event.dataTransfer?.getData(UI_ASSET_DRAG_TYPE);
      const asset = UI_ASSETS.find((each) => each.id === id);
      const view = viewRef.current;
      if (!asset || !view || !isOverCanvas(event)) {
        return;
      }
      event.preventDefault();
      latest.current(
        asset,
        view.toCanvasPoint({ x: event.clientX, y: event.clientY }),
      );
    };
    element.addEventListener('dragover', onDragOver);
    element.addEventListener('drop', onDrop);
    return () => {
      element.removeEventListener('dragover', onDragOver);
      element.removeEventListener('drop', onDrop);
    };
  }, [scope, viewRef]);
}
