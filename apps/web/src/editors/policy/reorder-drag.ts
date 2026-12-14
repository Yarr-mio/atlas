import type { DragEvent } from 'react';

/** 행 · 열 손잡이(⠿) 끌기(POL-24). 브라우저 끌어 놓기로 같은 표 안에서만 옮긴다 */
export const ReorderKind = { Row: 'row', Column: 'column' } as const;
export type ReorderKind = (typeof ReorderKind)[keyof typeof ReorderKind];

const MIME: Readonly<Record<ReorderKind, string>> = {
  row: 'application/x-polaris-policy-row',
  column: 'application/x-polaris-policy-column',
};
const SEPARATOR = ' ';
const MOVE = 'move';

export function reorderSource(kind: ReorderKind, tableId: string, id: string) {
  return {
    draggable: true,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      event.stopPropagation();
      event.dataTransfer.setData(MIME[kind], `${tableId}${SEPARATOR}${id}`);
      event.dataTransfer.effectAllowed = MOVE;
    },
  };
}

export interface ReorderTarget {
  kind: ReorderKind;
  tableId: string;
  index: number;
  onMove: (id: string, index: number) => void;
}

export function reorderTarget({ kind, tableId, index, onMove }: ReorderTarget) {
  return {
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (event.dataTransfer.types.includes(MIME[kind])) {
        event.preventDefault();
        event.dataTransfer.dropEffect = MOVE;
      }
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      const [table, id] = event.dataTransfer
        .getData(MIME[kind])
        .split(SEPARATOR);
      if (table === tableId && id) {
        event.preventDefault();
        onMove(id, index);
      }
    },
  };
}
