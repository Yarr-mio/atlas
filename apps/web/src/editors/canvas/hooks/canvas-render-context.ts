import { createContext, type ReactNode, useContext } from 'react';

export type RenderCanvasNode = (id: string) => ReactNode;

const EMPTY: RenderCanvasNode = () => null;

export const CanvasRenderContext = createContext<RenderCanvasNode>(EMPTY);

export function useRenderCanvasNode(): RenderCanvasNode {
  return useContext(CanvasRenderContext);
}
