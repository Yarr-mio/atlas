import type { QaTcSheet } from '@polaris/schema';
import type { QaTcXlsxPreviewSheet } from '@/features/qa/lib/qa-tc-xlsx-convert';
import { resultText } from '@/features/qa/lib/qa-tc-clipboard';
import { Badge, cx } from '@/ui';

const CHOICE =
  'inline-flex max-w-full cursor-pointer items-center gap-2 rounded-control border px-3 py-1.5 text-left text-body-sm text-text';
const CHOICE_OFF = 'border-border bg-surface hover:bg-surface-hover';
const CHOICE_ON = 'border-border-accent bg-surface-selected';

const PREVIEW_ROWS = 5;
const CELL =
  'max-w-48 truncate border-r border-b border-border-subtle px-2 py-1 text-left align-top';
const HEAD = `${CELL} bg-surface-subtle font-medium text-text-secondary`;

function PreviewTable({ sheet }: { sheet: QaTcSheet }) {
  return (
    <div className="overflow-auto rounded-card border border-border-subtle">
      <table className="w-full border-separate border-spacing-0 text-body-sm text-text">
        <thead>
          <tr>
            <th className={HEAD}>행 이름</th>
            {sheet.columns.map((column) => (
              <th key={column.id} className={HEAD}>
                {column.title}
              </th>
            ))}
            <th className={HEAD}>결과</th>
            <th className={HEAD}>비고</th>
          </tr>
        </thead>
        <tbody>
          {sheet.rows.slice(0, PREVIEW_ROWS).map((row, index) => (
            <tr key={row.id}>
              <td className={CELL}>{row.name || index + 1}</td>
              {sheet.columns.map((column) => (
                <td
                  key={column.id}
                  className={CELL}
                  title={row.cells[column.id]}
                >
                  {row.cells[column.id] ?? ''}
                </td>
              ))}
              <td className={CELL}>{resultText(row.result)}</td>
              <td className={CELL} title={row.note}>
                {row.note}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 가져올 시트별 미리보기와 열 처리 안내 */
function EnvChoices({
  item,
  selected,
  onToggle,
}: {
  item: QaTcXlsxPreviewSheet;
  selected: ReadonlySet<string>;
  onToggle: (columnId: string, checked: boolean) => void;
}) {
  const candidates = item.candidates.filter(
    (candidate) => candidate.convertible,
  );
  if (candidates.length === 0) {
    return null;
  }
  return (
    <fieldset className="rounded-control border border-border-subtle bg-surface-subtle px-3 py-2 text-left">
      <legend className="px-1 text-caption font-medium text-text-secondary">
        환경별 결과 열로 지정
      </legend>
      <div className="flex flex-wrap gap-2">
        {candidates.map((candidate) => {
          const column = item.sheet.columns.find(
            (entry) => entry.id === candidate.columnId,
          );
          const title = column?.title || column?.label || '이름 없는 열';
          const checked = selected.has(candidate.columnId);
          return (
            <label
              key={candidate.columnId}
              className={cx(CHOICE, checked ? CHOICE_ON : CHOICE_OFF)}
            >
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-accent"
                checked={checked}
                onChange={(event) =>
                  onToggle(candidate.columnId, event.currentTarget.checked)
                }
              />
              <span className="truncate">{title}</span>
              {candidate.suggested && <Badge tone="info">환경 결과 제안</Badge>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function QaTcXlsxPreview({
  sheets,
  selected = new Set<string>(),
  onToggle = () => undefined,
}: {
  sheets: readonly QaTcXlsxPreviewSheet[];
  selected?: ReadonlySet<string>;
  onToggle?: (columnId: string, checked: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {sheets.map(({ sheet, notices, candidates }) => (
        <section
          key={sheet.id}
          className="flex flex-col gap-3 rounded-card border border-border-subtle bg-surface p-4 text-left"
        >
          <h3 className="border-b border-border-subtle pb-2 text-left text-body font-medium text-text">
            {sheet.name}
            <span className="ml-2 text-caption font-normal text-text-secondary">
              열 {sheet.columns.length}개, 행 {sheet.rows.length}개
            </span>
          </h3>
          {notices.map((notice) => (
            <p key={notice} className="text-body-sm text-text-secondary">
              {notice}
            </p>
          ))}
          <EnvChoices
            item={{ sheet, notices, candidates }}
            selected={selected}
            onToggle={onToggle}
          />
          <PreviewTable sheet={sheet} />
          {sheet.rows.length > PREVIEW_ROWS && (
            <p className="text-caption text-text-tertiary">
              처음 {PREVIEW_ROWS}행만 보입니다
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
