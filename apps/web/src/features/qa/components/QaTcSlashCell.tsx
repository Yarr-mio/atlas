import { QA_TC_CELL_MAX } from '@polaris/schema';
import { useId } from 'react';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import type { QaTcGridContext } from '@/features/qa/components/QaTcGridParts';
import { QaTcSlashMenu } from '@/features/qa/components/QaTcSlashMenu';
import type { QaTcLocation } from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcPoint } from '@/features/qa/lib/qa-tc-selection-range';
import { qaTcSlashWrite } from '@/features/qa/lib/qa-tc-slash-pick';

export function QaTcSlashCell({
  value,
  label,
  readOnly,
  location,
  ctx,
  point,
  query,
  write,
  columnId,
}: {
  value: string;
  label: string;
  readOnly: boolean;
  location: QaTcLocation;
  ctx: QaTcGridContext;
  point: QaTcPoint;
  query: string;
  write: (value: string) => void;
  columnId: string;
}) {
  const anchor = `--qa-tc-slash-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <div className="relative" style={{ anchorName: anchor }}>
      <QaTcCellInput
        label={label}
        value={value}
        maxLength={QA_TC_CELL_MAX}
        readOnly={readOnly}
        location={location}
        peers={ctx.peers}
        onLocate={ctx.onLocate}
        onWrite={write}
        point={point}
      />
      <QaTcSlashMenu
        query={query}
        anchor={anchor}
        onPick={(pick) =>
          write(
            qaTcSlashWrite(pick, (type) =>
              ctx.actions.setColumnType(ctx.sheetId, columnId, type),
            ),
          )
        }
      />
    </div>
  );
}
