import type { DragEvent } from 'react';

/** 컬럼 줄 끌기. 브라우저 끌어 놓기로 같은 테이블 안에서만 옮긴다 */
const MIME = 'application/x-polaris-erd-column';
const SEPARATOR = ' ';
const MOVE = 'move';

export function columnDragSource(tableId: string, columnId: string) {
  return {
    draggable: true,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      event.stopPropagation();
      event.dataTransfer.setData(MIME, `${tableId}${SEPARATOR}${columnId}`);
      event.dataTransfer.effectAllowed = MOVE;
    },
  };
}

export function columnDropTarget(
  tableId: string,
  onDropColumn: (columnId: string) => void,
) {
  return {
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (event.dataTransfer.types.includes(MIME)) {
        event.preventDefault();
        event.dataTransfer.dropEffect = MOVE;
      }
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      const [table, column] = event.dataTransfer.getData(MIME).split(SEPARATOR);
      if (table === tableId && column) {
        event.preventDefault();
        onDropColumn(column);
      }
    },
  };
}
