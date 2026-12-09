export const CARD_WIDTH = 220;
export const CARD_HEADER_HEIGHT = 36;
export const ROW_HEIGHT = 28;
export const ROWS_PER_CARD = 3;
export const PORT_WIDTH = 18;
export const GRID_GAP = 80;
export const MIN_ZOOM = 0.02;
export const MAX_ZOOM = 4;

export const cardHeight = (rowCount: number) => CARD_HEADER_HEIGHT + rowCount * ROW_HEIGHT;
export const rowCenterY = (row: number) => CARD_HEADER_HEIGHT + row * ROW_HEIGHT + ROW_HEIGHT / 2;
export const rowAtOffsetY = (offsetY: number) => Math.floor((offsetY - CARD_HEADER_HEIGHT) / ROW_HEIGHT);

export type Card = {
  id: string;
  x: number;
  y: number;
  title: string;
  rows: string[];
};

export interface RowRef {
  card: string;
  row: number;
}

export interface Link {
  id: string;
  from: RowRef;
  to: RowRef;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}
