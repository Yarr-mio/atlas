import { CARD_WIDTH, type Card, cardHeight, MAX_ZOOM, MIN_ZOOM, PORT_WIDTH, rowCenterY, type Viewport } from '@/model';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const CULL_MARGIN_PX = 200;
const FIT_PADDING = 0.1;
const EDGE_CURVE = 60;

export const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

export const cardRect = (card: Card): Rect => ({ x: card.x, y: card.y, w: CARD_WIDTH, h: cardHeight(card.rows.length) });

export const intersects = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function visibleWorldRect(viewport: Viewport, width: number, height: number): Rect {
  const margin = CULL_MARGIN_PX / viewport.zoom;
  return {
    x: -viewport.x / viewport.zoom - margin,
    y: -viewport.y / viewport.zoom - margin,
    w: width / viewport.zoom + margin * 2,
    h: height / viewport.zoom + margin * 2,
  };
}

export const screenToWorld = (viewport: Viewport, sx: number, sy: number) => ({
  x: (sx - viewport.x) / viewport.zoom,
  y: (sy - viewport.y) / viewport.zoom,
});

export function zoomAt(viewport: Viewport, sx: number, sy: number, nextZoom: number): Viewport {
  const zoom = clampZoom(nextZoom);
  const world = screenToWorld(viewport, sx, sy);
  return { x: sx - world.x * zoom, y: sy - world.y * zoom, zoom };
}

export function fitViewport(cards: Iterable<Card>, width: number, height: number): Viewport {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const card of cards) {
    const r = cardRect(card);
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + r.w);
    maxY = Math.max(maxY, r.y + r.h);
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, zoom: 1 };
  const zoom = clampZoom(Math.min(width / (maxX - minX), height / (maxY - minY)) * (1 - FIT_PADDING));
  return { x: (width - (maxX - minX) * zoom) / 2 - minX * zoom, y: (height - (maxY - minY) * zoom) / 2 - minY * zoom, zoom };
}

export function portPoint(card: Card, row: number) {
  return { x: card.x + CARD_WIDTH - PORT_WIDTH / 2, y: card.y + rowCenterY(row) };
}

export function edgePath(a: { x: number; y: number }, b: { x: number; y: number }) {
  return `M ${a.x} ${a.y} C ${a.x + EDGE_CURVE} ${a.y}, ${b.x + EDGE_CURVE} ${b.y}, ${b.x} ${b.y}`;
}

export function normalizeRect(x0: number, y0: number, x1: number, y1: number): Rect {
  return { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
}
