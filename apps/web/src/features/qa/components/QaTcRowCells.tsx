import {
  QA_TC_CELL_MAX,
  QA_TC_NOTE_MAX,
  QaTcColumnKind,
  qaTcEnvColumnName,
  type QaTcColumn,
  type QaTcRow,
} from '@polaris/schema';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import { QaTcEnvCell } from '@/features/qa/components/QaTcEnvCell';
import type { QaTcGridContext } from '@/features/qa/components/QaTcGridParts';
import { QA_TC_CELL } from '@/features/qa/components/qa-tc-grid-style';
import { QaTcResultSelect } from '@/features/qa/components/QaTcResultSelect';
import type { QaTcLocation } from '@/features/qa/hooks/use-qa-tc-selection';
import { columnHeadLabel } from '@/features/qa/lib/qa-tc-view';

const RESULT_OFFSET = 1;

export function QaTcFixedCells({
  row,
  index,
  ctx,
  location,
  columns,
}: {
  row: QaTcRow;
  index: number;
  ctx: QaTcGridContext;
  location: QaTcLocation;
  columns: readonly QaTcColumn[];
}) {
  const resultOffset = ctx.hideResult ? 0 : RESULT_OFFSET;
  return (
    <>
      {!ctx.hideResult && (
        <td className={QA_TC_CELL}>
          <QaTcResultSelect
            label={`${index + 1}행 상태`}
            value={row.result}
            readOnly={ctx.readOnly}
            location={location}
            peers={ctx.peers}
            onLocate={ctx.onLocate}
            onChange={(result) =>
              ctx.actions.setResult(ctx.sheetId, row.id, result)
            }
            point={{ row: index, col: columns.length + RESULT_OFFSET }}
          />
        </td>
      )}
      <td className={QA_TC_CELL}>
        <QaTcCellInput
          label={`${index + 1}행 비고`}
          value={row.note}
          maxLength={QA_TC_NOTE_MAX}
          multiline
          mention
          readOnly={ctx.readOnly}
          location={location}
          peers={ctx.peers}
          onLocate={ctx.onLocate}
          onWrite={(value) =>
            ctx.actions.setRowField(ctx.sheetId, row.id, 'note', value)
          }
          point={{ row: index, col: columns.length + resultOffset + 1 }}
        />
      </td>
    </>
  );
}

export function QaTcDataCell({
  row,
  index,
  column,
  columnIndex,
  ctx,
}: {
  row: QaTcRow;
  index: number;
  column: QaTcColumn;
  columnIndex: number;
  ctx: QaTcGridContext;
}) {
  const label = `${index + 1}행 ${column.title || columnHeadLabel(columnIndex, column.label)}`;
  const location = {
    sheetId: ctx.sheetId,
    rowId: row.id,
    columnId: column.id,
  };
  const point = { row: index, col: columnIndex + 1 };
  const value = row.cells[column.id] ?? '';
  if (column.kind === QaTcColumnKind.envResult) {
    return (
      <td className={QA_TC_CELL}>
        <QaTcEnvCell
          label={`${index + 1}행 ${qaTcEnvColumnName(column)} 결과`}
          value={value}
          readOnly={ctx.readOnly}
          location={location}
          peers={ctx.peers}
          onLocate={ctx.onLocate}
          onChange={(next) =>
            ctx.actions.setCell(ctx.sheetId, row.id, column.id, next)
          }
          point={point}
        />
      </td>
    );
  }
  return (
    <td className={QA_TC_CELL}>
      <QaTcCellInput
        label={label}
        value={value}
        maxLength={QA_TC_CELL_MAX}
        multiline
        mention
        readOnly={ctx.readOnly}
        location={location}
        peers={ctx.peers}
        onLocate={ctx.onLocate}
        onWrite={(next) =>
          ctx.actions.setCell(ctx.sheetId, row.id, column.id, next)
        }
        point={point}
      />
    </td>
  );
}
