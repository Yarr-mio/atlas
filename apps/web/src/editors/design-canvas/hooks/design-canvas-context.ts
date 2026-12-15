import type { ScreenNodeView } from '@polaris/doc-model';
import { createContext, useContext } from 'react';

/** 노드가 읽는 편집기 문맥: id → 레이어 노드 */
export const DesignCanvasContext = createContext<
  ReadonlyMap<string, ScreenNodeView>
>(new Map());

export function useScreenNode(id: string): ScreenNodeView | undefined {
  return useContext(DesignCanvasContext).get(id);
}
