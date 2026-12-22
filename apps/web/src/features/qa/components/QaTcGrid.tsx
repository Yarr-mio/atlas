import type { QaTcContent, QaTcSheet } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { useRef } from 'react';
import {
  QaTcGridKeysContext,
  useQaTcGridKeys,
} from '@/features/qa/hooks/use-qa-tc-grid-keys';
import type { UndoOrigin } from '@/shared/undo';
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
import { QaTcEnvAdd } from '@/features/qa/components/QaTcEnvColumns';
import { hidesQaTcResult } from '@/features/qa/lib/qa-tc-selection-range';
import { useQaTcRowDrag } from '@/features/qa/hooks/use-qa-tc-row-drag';

export interface QaTcGridProps {
  sheet: QaTcSheet;
  content: QaTcContent;
  origin: UndoOrigin;
  onNotice: (message: string | null) => void;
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
        {!ctx.readOnly && (
          <th className={cx(QA_TC_HEAD, 'w-36')} rowSpan={2}>
            <QaTcEnvAdd
              sheetId={sheet.id}
              columns={sheet.columns}
              actions={ctx.actions}
              onNotice={ctx.onNotice}
            />
          </th>
        )}
        {!ctx.hideResult && (
          <th className={cx(QA_TC_HEAD, 'w-44 min-w-44')} rowSpan={2}>
            상태
          </th>
        )}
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
  content,
  origin,
  onNotice,
  readOnly,
  peers,
  actions,
  onLocate,
  onDelete,
}: QaTcGridProps) {
  const drag = useQaTcRowDrag(
    sheet.rows.map((row) => row.id),
    (rowId, after) => actions.moveRow(sheet.id, rowId, after),
  );
  const ctx: QaTcGridContext = {
    sheetId: sheet.id,
    readOnly,
    peers,
    actions,
    onLocate,
    onDelete: (kind, itemId) => onDelete(kind, itemId),
    onNotice,
    rowCount: sheet.rows.length,
    hideResult: hidesQaTcResult(sheet),
    onMoveRow: (rowId, afterRowId) =>
      actions.moveRow(sheet.id, rowId, afterRowId),
    onDragStart: drag.start,
    rowIds: sheet.rows.map((row) => row.id),
    draggingId: drag.draggingId,
  };
  return (
    <QaTcGridBody
      {...{ sheet, content, origin, onNotice, readOnly, actions, ctx }}
    />
  );
}

function QaTcGuide() {
  return (
    <p className="px-2 py-1 text-caption text-text-tertiary">
      행 이름은 원하는 만큼 셀을 선택한 후 복제하면 자동으로 번호가 매겨져요.
      일반 셀과 비고에서는 Shift+Enter로 줄바꿈할 수 있어요.
    </p>
  );
}

function QaTcGridBody({
  sheet,
  content,
  origin,
  onNotice,
  readOnly,
  actions,
  ctx,
}: Pick<
  QaTcGridProps,
  'sheet' | 'content' | 'origin' | 'onNotice' | 'readOnly' | 'actions'
> & { ctx: QaTcGridContext }) {
  const root = useRef<HTMLDivElement>(null);
  const grid = useQaTcGridKeys({
    sheet,
    content,
    readOnly,
    actions,
    origin,
    root,
    onNotice,
  });
  return (
    <QaTcGridKeysContext.Provider value={grid.keys}>
      <div
        ref={root}
        tabIndex={-1}
        className="overflow-auto rounded-card border border-border-subtle bg-surface outline-none"
        {...grid.handlers}
      >
        <QaTcGuide />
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
    </QaTcGridKeysContext.Provider>
  );
}
