import type { RefObject } from 'react';
import { useUiAssetDrop } from '@/editors/design-canvas/assets/hooks/use-ui-asset-drop';
import {
  type InsertUiAsset,
  type UiAssetInsertInput,
  useUiAssetInsert,
} from '@/editors/design-canvas/assets/hooks/use-ui-asset-insert';

export interface UiAssetsInput extends UiAssetInsertInput {
  /** 끌어 놓기를 받는 편집기 영역 */
  scope: RefObject<HTMLElement | null>;
}

/** UI 에셋(CV-3): 카드 누르기 · 캔버스에 끌어 놓기로 넣는다. 카드가 부를 넣기 함수 */
export function useUiAssets({ scope, ...input }: UiAssetsInput): InsertUiAsset {
  const insert = useUiAssetInsert(input);
  useUiAssetDrop({ scope, viewRef: input.viewRef, insert });
  return insert;
}
