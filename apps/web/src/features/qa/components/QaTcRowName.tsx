import { QA_TC_NAME_MAX, type QaTcColumn, type QaTcRow } from '@polaris/schema';
import { Trash2 } from 'lucide-react';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import type { QaTcGridContext } from '@/features/qa/components/QaTcGridParts';
import { QA_TC_CELL } from '@/features/qa/components/qa-tc-grid-style';
import { QaTcOpenButton } from '@/features/qa/components/QaTcOpenButton';
import { QaTcOutcomeBadge } from '@/features/qa/components/QaTcOutcomeBadge';
import { useQaTcCellKeys } from '@/features/qa/hooks/qa-tc-grid-context';
import { rangeBounds } from '@/features/qa/lib/qa-tc-selection-range';
import { qaTcOpenLabel } from '@/features/qa/lib/qa-tc-detail';
import { rowNameLabel } from '@/features/qa/lib/qa-tc-view';
import { cx, IconButton } from '@/ui';

function rowSelected(
  range: ReturnType<typeof useQaTcCellKeys>['range'],
  index: number,
) {
  if (!range) {
    return false;
  }
  const bounds = rangeBounds(range);
  return index >= bounds.top && index <= bounds.bottom;
}

export function QaTcRowName({
  row,
  index,
  columns,
  ctx,
}: {
  row: QaTcRow;
  index: number;
  columns: readonly QaTcColumn[];
  ctx: QaTcGridContext;
}) {
  const keys = useQaTcCellKeys();
  const revealed = ctx.openRowId === row.id || rowSelected(keys.range, index);
  return (
    <th
      scope="row"
      className={cx(QA_TC_CELL, 'font-normal')}
      data-tc-row-id={row.id}
    >
      <div className="flex items-center">
        <QaTcOpenButton
          label={qaTcOpenLabel(row.name, index)}
          rowId={row.id}
          revealed={revealed}
          onOpen={() => ctx.onOpenRow(row.id)}
        />
        <div className="min-w-0 flex-1">
          <QaTcCellInput
            label={`${index + 1}행 이름`}
            value={row.name}
            placeholder={rowNameLabel('', index)}
            maxLength={QA_TC_NAME_MAX}
            readOnly={ctx.readOnly}
            location={{ sheetId: ctx.sheetId, rowId: row.id, columnId: null }}
            peers={ctx.peers}
            onLocate={ctx.onLocate}
            onWrite={(value) =>
              ctx.actions.setRowField(ctx.sheetId, row.id, 'name', value)
            }
            point={{ row: index, col: 0 }}
          />
        </div>
        <QaTcOutcomeBadge row={row} columns={columns} />
        {!ctx.readOnly && (
          <IconButton
            label={`${index + 1}행 삭제`}
            variant="ghost"
            size="sm"
            icon={<Trash2 aria-hidden />}
            onClick={() => ctx.onDelete('row', row.id)}
          />
        )}
      </div>
    </th>
  );
}
