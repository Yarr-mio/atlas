import type { PointerEvent } from 'react';
import { QaTcRowHandle } from '@/features/qa/components/QaTcRowHandle';
import type { QaTcGridContext } from '@/features/qa/components/QaTcGridParts';

const MOVE_UP_OFFSET = 2;

export function QaTcRowMove({
  rowId,
  index,
  ctx,
}: {
  rowId: string;
  index: number;
  ctx: QaTcGridContext;
}) {
  if (ctx.readOnly) {
    return null;
  }
  const previous =
    index >= MOVE_UP_OFFSET
      ? (ctx.rowIds[index - MOVE_UP_OFFSET] ?? null)
      : null;
  return (
    <QaTcRowHandle
      index={index}
      first={index === 0}
      last={index === ctx.rowCount - 1}
      onMoveUp={() => ctx.onMoveRow(rowId, previous)}
      onMoveDown={() => ctx.onMoveRow(rowId, ctx.rowIds[index + 1] ?? rowId)}
      onDragStart={(event: PointerEvent<HTMLElement>) =>
        ctx.onDragStart(rowId, event)
      }
    />
  );
}
