import type { ComponentType } from 'react';
import type * as Y from 'yjs';
import type { Viewport } from '@/model';

export interface ClientPoint {
  x: number;
  y: number;
}

export interface EngineHandle {
  setViewport(viewport: Viewport): void;
  getViewport(): Viewport;
  fitAll(): void;
  getSelection(): string[];
  cardElement(cardId: string): Element | null;
  rowPort(cardId: string, row: number): ClientPoint | null;
  rowInput(cardId: string, row: number): HTMLInputElement | null;
  beginConnect(): void;
}

export interface EngineProps {
  doc: Y.Doc;
  onReady: (handle: EngineHandle) => void;
}

export type EngineModule = { default: ComponentType<EngineProps> };

export function centerOf(element: Element | null): ClientPoint | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}
