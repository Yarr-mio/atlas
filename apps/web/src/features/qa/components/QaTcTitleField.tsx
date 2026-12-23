import { QA_TC_TITLE_MAX, type QaTcColumn } from '@polaris/schema';
import { useId, useState } from 'react';
import { QaTcCellInput } from '@/features/qa/components/QaTcCellInput';
import type { QaTcGridContext } from '@/features/qa/components/QaTcGridParts';
import {
  QaTcSlashMenu,
  slashQuery,
} from '@/features/qa/components/QaTcSlashMenu';
import type { QaTcLocation } from '@/features/qa/hooks/use-qa-tc-selection';
import { QaTcSlashKind } from '@/features/qa/lib/qa-tc-slash';
import { columnHeadLabel } from '@/features/qa/lib/qa-tc-view';

export function QaTcTitleField({
  column,
  index,
  head,
  ctx,
  location,
}: {
  column: QaTcColumn;
  index: number;
  head: string;
  ctx: QaTcGridContext;
  location: QaTcLocation;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? column.title;
  const query = slashQuery(value);
  const anchor = `--qa-tc-title-slash-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <div className="relative" style={{ anchorName: anchor }}>
      <QaTcCellInput
        label={`${head} 열 제목`}
        value={value}
        placeholder={columnHeadLabel(index, column.label)}
        maxLength={QA_TC_TITLE_MAX}
        readOnly={ctx.readOnly}
        location={location}
        peers={ctx.peers}
        onLocate={ctx.onLocate}
        onWrite={(next) => writeTitle(next, column, ctx, setDraft)}
      />
      {query !== null && !ctx.readOnly && (
        <QaTcSlashMenu
          query={query}
          columnsOnly
          anchor={anchor}
          onPick={(pick) => {
            if (pick.kind === QaTcSlashKind.column) {
              ctx.actions.setColumnType(ctx.sheetId, column.id, pick.type);
            }
            setDraft(null);
          }}
        />
      )}
    </div>
  );
}

function writeTitle(
  next: string,
  column: QaTcColumn,
  ctx: QaTcGridContext,
  setDraft: (value: string | null) => void,
) {
  if (slashQuery(next) !== null) {
    setDraft(next);
    return;
  }
  setDraft(null);
  ctx.actions.setColumn(ctx.sheetId, column.id, 'title', next);
}
