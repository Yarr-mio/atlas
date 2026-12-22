import {
  QaTcColumnKind,
  qaTcEnvColumnName,
  qaTcEnvResultValue,
  type QaTcColumn,
  type QaTcResult,
  type QaTcRow,
  type QaTcSheet,
} from '@polaris/schema';
import { useState } from 'react';
import { QaTcResultButtons } from '@/features/qa/components/QaTcResultButtons';
import { resultChoice } from '@/features/qa/components/QaTcResultMenu';
import type { QaTcActions } from '@/features/qa/lib/qa-tc-commands';
import { Badge } from '@/ui';

function envStored(row: QaTcRow, columnId: string): string {
  return row.cells[columnId] ?? '';
}

function envValue(stored: string): QaTcResult | null | undefined {
  return qaTcEnvResultValue(stored);
}

function EnvMark({ stored }: { stored: string }) {
  const parsed = envValue(stored);
  if (parsed === undefined) {
    return (
      <span className="inline-flex min-w-0 items-center gap-1" title={stored}>
        <span className="truncate text-body-sm text-text">{stored}</span>
        <Badge tone="warning">확인 필요</Badge>
      </span>
    );
  }
  const choice = resultChoice(parsed);
  return (
    <Badge tone={choice.tone} dot>
      {choice.label}
    </Badge>
  );
}

function EnvItem({
  column,
  stored,
  readOnly,
  open,
  onToggle,
}: {
  column: QaTcColumn;
  stored: string;
  readOnly: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const name = qaTcEnvColumnName(column);
  const mark = <EnvMark stored={stored} />;
  if (readOnly) {
    return (
      <span className="inline-flex min-w-0 items-center gap-1">
        <span className="text-body-sm text-text">{name}</span>
        {mark}
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-label={`${name} 결과`}
      aria-pressed={open}
      className="inline-flex min-w-0 items-center gap-1 rounded-control"
      onClick={onToggle}
    >
      <span className="text-body-sm text-text">{name}</span>
      {mark}
    </button>
  );
}

/** 환경별 결과 한 줄 라벨과 고른 환경 버튼 */
export function QaTcEnvResults({
  sheet,
  row,
  readOnly,
  actions,
}: {
  sheet: QaTcSheet;
  row: QaTcRow;
  readOnly: boolean;
  actions: QaTcActions;
}) {
  const columns = sheet.columns.filter(
    (column) => column.kind === QaTcColumnKind.envResult,
  );
  const [openId, setOpenId] = useState<string | null>(null);
  if (columns.length === 0) {
    return null;
  }
  const open = columns.find((column) => column.id === openId);
  return (
    <section className="flex flex-col gap-2 border-b border-border-subtle px-4 py-3">
      <h3 className="text-caption font-medium text-text-secondary">
        환경별 결과
      </h3>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {columns.map((column, index) => (
          <span key={column.id} className="inline-flex items-center gap-2">
            {index > 0 && (
              <span aria-hidden className="text-text-tertiary">
                ·
              </span>
            )}
            <EnvItem
              column={column}
              stored={envStored(row, column.id)}
              readOnly={readOnly}
              open={openId === column.id}
              onToggle={() =>
                setOpenId((current) =>
                  current === column.id ? null : column.id,
                )
              }
            />
          </span>
        ))}
      </div>
      {open && !readOnly && (
        <QaTcResultButtons
          label={`${qaTcEnvColumnName(open)} 결과`}
          value={envValue(envStored(row, open.id)) ?? null}
          stored={envStored(row, open.id)}
          readOnly={readOnly}
          onChange={(next) =>
            actions.setCell(sheet.id, row.id, open.id, next ?? '')
          }
        />
      )}
    </section>
  );
}
