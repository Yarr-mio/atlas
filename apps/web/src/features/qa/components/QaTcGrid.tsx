import type { QaTcSheet } from '@polaris/schema';
import { Plus } from 'lucide-react';
import {
  QA_TC_HEAD,
  QaTcColumnHead,
  QaTcColumnTitle,
  QaTcRowView,
  type QaTcGridContext,
} from '@/features/qa/components/QaTcGridParts';
import type { QaTcDeleteKind } from '@/features/qa/components/QaTcDeleteDialog';
import type {
  QaTcLocation,
  QaTcPeerSelection,
} from '@/features/qa/hooks/use-qa-tc-selection';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import { Button, cx, IconButton } from '@/ui';

export interface QaTcGridProps {
  sheet: QaTcSheet;
  readOnly: boolean;
  peers: readonly QaTcPeerSelection[];
  actions: QaTcActions;
  onLocate: (location: QaTcLocation | null) => void;
  onDelete: (kind: QaTcDeleteKind, itemId: string) => void;
}

function QaTcHead({ sheet, ctx }: { sheet: QaTcSheet; ctx: QaTcGridContext }) {
  return (
    <thead>
      <tr>
        <th className={cx(QA_TC_HEAD, 'w-32')} rowSpan={2}>
          행 이름
        </th>
        {sheet.columns.map((column, index) => (
          <QaTcColumnHead
            key={column.id}
            column={column}
            index={index}
            ctx={ctx}
          />
        ))}
        <th className={cx(QA_TC_HEAD, 'w-36')} rowSpan={2}>
          결과
        </th>
        <th className={cx(QA_TC_HEAD, 'min-w-44')} rowSpan={2}>
          비고
        </th>
        {!ctx.readOnly && (
          <th className={cx(QA_TC_HEAD, 'w-10')} rowSpan={2}>
            <IconButton
              label="열 추가"
              variant="ghost"
              size="sm"
              icon={<Plus aria-hidden />}
              onClick={() => ctx.actions.addColumn(sheet.id)}
            />
          </th>
        )}
      </tr>
      <tr>
        {sheet.columns.map((column, index) => (
          <QaTcColumnTitle
            key={column.id}
            column={column}
            index={index}
            ctx={ctx}
          />
        ))}
      </tr>
    </thead>
  );
}

export function QaTcGrid({
  sheet,
  readOnly,
  peers,
  actions,
  onLocate,
  onDelete,
}: QaTcGridProps) {
  const ctx: QaTcGridContext = {
    sheetId: sheet.id,
    readOnly,
    peers,
    actions,
    onLocate,
    onDelete: (kind, itemId) => onDelete(kind, itemId),
  };
  return (
    <div className="overflow-auto rounded-card border border-border-subtle bg-surface">
      <table className="w-full border-separate border-spacing-0 text-body-sm">
        <QaTcHead sheet={sheet} ctx={ctx} />
        <tbody>
          {sheet.rows.map((row, index) => (
            <QaTcRowView
              key={row.id}
              row={row}
              index={index}
              columns={sheet.columns}
              ctx={ctx}
            />
          ))}
        </tbody>
      </table>
      {!readOnly && (
        <Button
          variant="ghost"
          size="sm"
          className="m-1"
          leadingIcon={<Plus aria-hidden />}
          onClick={() => actions.addRow(sheet.id)}
        >
          행 추가
        </Button>
      )}
    </div>
  );
}
