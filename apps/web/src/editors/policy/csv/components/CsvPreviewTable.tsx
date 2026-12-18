import { PolicyImportKind, type PolicyImportStatus } from '@polaris/doc-model';
import { CSV_PREVIEW_ROWS } from '@/editors/policy/csv/lib/csv-config';
import {
  CHOICE_OPTIONS,
  type ConflictChoice,
  INVALID_LABEL,
  OVERWRITE,
  SKIP,
  STATUS_LABEL,
} from '@/editors/policy/csv/lib/csv-status-labels';
import type { CsvImportPlan } from '@/editors/policy/csv/hooks/use-csv-import-plan';
import { Badge, Select } from '@/ui';

const CELL = 'border-b border-border-subtle px-3 py-2 text-left align-middle';

interface ActionCellProps {
  index: number;
  status: PolicyImportStatus;
  plan: CsvImportPlan;
}

/** 겹친 행은 건너뛰기 / 덮어쓰기, 잘못된 행은 이유 */
function ActionCell({ index, status, plan }: ActionCellProps) {
  if (status.kind === PolicyImportKind.Invalid) {
    return (
      <span className="text-text-secondary">
        {INVALID_LABEL[status.reason]}
      </span>
    );
  }
  if (status.kind === PolicyImportKind.New) {
    return null;
  }
  return (
    <Select<ConflictChoice>
      label={`${index + 1}행 처리`}
      hideLabel
      size="sm"
      className="w-fit"
      value={plan.overwrite.has(index) ? OVERWRITE : SKIP}
      options={CHOICE_OPTIONS}
      onChange={(choice) => plan.setChoice(index, choice === OVERWRITE)}
    />
  );
}

interface PreviewRowProps {
  index: number;
  row: readonly string[];
  status: PolicyImportStatus;
  plan: CsvImportPlan;
}

function PreviewRow({ index, row, status, plan }: PreviewRowProps) {
  const badge = STATUS_LABEL[status.kind];
  return (
    <tr>
      <td className={CELL}>{index + 1}</td>
      <td className={CELL}>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </td>
      {plan.columnTitles.map((_, column) => (
        <td
          key={column}
          className={`${CELL} max-w-48 truncate`}
          title={row[column]}
        >
          {row[column]}
        </td>
      ))}
      <td className={CELL}>
        <ActionCell index={index} status={status} plan={plan} />
      </td>
    </tr>
  );
}

/** 미리보기(POL-10): 행마다 판정 · 들어갈 열 · 처리. 처음 CSV_PREVIEW_ROWS행만 그린다 */
export function CsvPreviewTable({ plan }: { plan: CsvImportPlan }) {
  const shown = plan.rows.slice(0, CSV_PREVIEW_ROWS);
  return (
    <div className="flex flex-col gap-2">
      <div className="relative max-h-80 overflow-auto rounded-control border border-border">
        <table className="w-full border-collapse text-body-sm">
          <caption className="sr-only">CSV 미리보기</caption>
          <thead className="sticky top-0 z-10 bg-surface-subtle text-text-secondary">
            <tr>
              {['#', '판정', ...plan.columnTitles, '처리'].map(
                (title, index) => (
                  <th key={index} scope="col" className={CELL}>
                    {title}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, index) => {
              const status = plan.statuses[index];
              return (
                status && (
                  <PreviewRow
                    key={index}
                    index={index}
                    row={row}
                    status={status}
                    plan={plan}
                  />
                )
              );
            })}
          </tbody>
        </table>
      </div>
      {plan.rows.length > shown.length && (
        <p className="text-body-sm text-text-secondary">
          처음 {CSV_PREVIEW_ROWS}행만 보입니다(전체 {plan.rows.length}행).
        </p>
      )}
    </div>
  );
}
