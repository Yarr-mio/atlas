import { QA_TC_CELL_MAX, QaTcColumnType } from '@polaris/schema';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import type { QaTcGridContext } from '@/features/qa/components/QaTcGridParts';
import { QaTcSlashField } from '@/features/qa/components/QaTcSlashField';
import type { QaTcLocation } from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcSlash } from '@/features/qa/hooks/use-qa-tc-slash';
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
  onPicked,
  columnId,
  type,
  slash,
}: {
  value: string;
  label: string;
  readOnly: boolean;
  location: QaTcLocation;
  ctx: QaTcGridContext;
  point: QaTcPoint;
  query: string | null;
  write: (value: string) => void;
  onPicked: (value: string) => void;
  columnId: string;
  type: string;
  slash: QaTcSlash;
}) {
  return (
    <QaTcSlashField
      slash={slash}
      query={query}
      onPick={(pick) =>
        onPicked(
          qaTcSlashWrite(pick, (next) =>
            ctx.actions.setColumnType(ctx.sheetId, columnId, next),
          ),
        )
      }
    >
      <QaTcCellInput
        label={label}
        value={value}
        maxLength={QA_TC_CELL_MAX}
        multiline={type === QaTcColumnType.text || type === QaTcColumnType.url}
        mention={type === QaTcColumnType.text || type === QaTcColumnType.person}
        readOnly={readOnly}
        location={location}
        peers={ctx.peers}
        onLocate={ctx.onLocate}
        onWrite={write}
        point={point}
      />
    </QaTcSlashField>
  );
}
