import type { MouseEvent } from 'react';
import { CellMarks } from '@/features/qa/components/QaTcCellFrame';
import { QaTcFormatView } from '@/features/qa/components/QaTcFormatView';
import {
  selectionClass,
  useQaTcCellKeys,
} from '@/features/qa/hooks/qa-tc-grid-context';
import {
  peersAt,
  type QaTcLocation,
  type QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcPoint } from '@/features/qa/lib/qa-tc-selection-range';

/** 목록과 글자 서식을 보여 주는 셀 */
export function QaTcFormatCell({
  value,
  point,
  readOnly,
  location,
  peers,
}: {
  value: string;
  point: QaTcPoint;
  readOnly: boolean;
  location: QaTcLocation;
  peers: readonly QaTcPeerSelection[];
}) {
  const keys = useQaTcCellKeys();
  const marks = selectionClass(keys, point);
  const edit = (event: MouseEvent) => {
    if (!event.shiftKey) {
      keys.startEditing(point);
    }
  };
  return (
    <div
      data-tc-row={point.row}
      data-tc-col={point.col}
      data-tc-selected={marks.selected || undefined}
    >
      <CellMarks marks={marks} peers={peersAt(peers, location)} />
      <QaTcFormatView value={value} onEdit={readOnly ? undefined : edit} />
    </div>
  );
}
