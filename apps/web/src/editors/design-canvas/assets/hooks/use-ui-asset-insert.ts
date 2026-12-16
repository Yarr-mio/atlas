import {
  pasteScreenClip,
  type ScreenNodeView,
  type ScreenPoint,
} from '@polaris/doc-model';
import { type RefObject, useCallback } from 'react';
import type * as Y from 'yjs';
import { type CanvasView, visibleCenter } from '@/editors/canvas';
import { uiAssetClip } from '@/editors/design-canvas/assets/lib/asset-clip';
import type { UiAsset } from '@/editors/design-canvas/assets/lib/ui-asset-types';
import { pastePlace } from '@/editors/design-canvas/commands';
import { themeHex } from '@/editors/design-canvas/lib/theme-color';
import { HALF } from '@/shared/geometry';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

export interface UiAssetInsertInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 레이어 순서 노드(selectScreenNodes) */
  nodes: readonly ScreenNodeView[];
  viewRef: RefObject<CanvasView | null>;
  /** 넣은 그룹을 고른다 */
  setSelected: (ids: ReadonlySet<string>) => void;
}

/** 에셋을 캔버스에 넣는다(CV+4). center가 없으면 보이는 가운데. 넣었으면 true */
export type InsertUiAsset = (asset: UiAsset, center?: ScreenPoint) => boolean;

/**
 * 에셋 넣기: 가운데가 center에 오게, 놓인 자리의 가장 안쪽 프레임 안에(붙여넣기와 같은 규칙) 그룹째 만든다.
 * 붙여넣기 명령(pasteScreenClip) 한 번이라 ⌘Z 한 번에 사라진다
 */
export function useUiAssetInsert({
  doc,
  undoOrigin,
  nodes,
  viewRef,
  setSelected,
}: UiAssetInsertInput): InsertUiAsset {
  return useCallback(
    (asset, center) => {
      const at = center ?? visibleCenter(viewRef.current);
      if (!at) {
        return false;
      }
      const corner = {
        x: at.x - asset.width / HALF,
        y: at.y - asset.height / HALF,
      };
      const clip = uiAssetClip(asset, corner, themeHex);
      const place = pastePlace(nodes, clip, corner);
      const ids = asUndoStep(undoOrigin, () =>
        pasteScreenClip(doc, clip, place, undoOrigin),
      );
      setSelected(new Set(ids));
      return ids.length > 0;
    },
    [doc, undoOrigin, nodes, viewRef, setSelected],
  );
}
