import type { QaTcSheet } from '@polaris/schema';
import type { QaTcXlsxPreviewSheet } from '@/features/qa/lib/qa-tc-xlsx-convert';
import { resultText } from '@/features/qa/lib/qa-tc-clipboard';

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
export function QaTcXlsxPreview({
  sheets,
}: {
  sheets: readonly QaTcXlsxPreviewSheet[];
}) {
  return (
    <div className="flex flex-col gap-4">
      {sheets.map(({ sheet, notices }) => (
        <section key={sheet.id} className="flex flex-col gap-2">
          <h3 className="text-body font-medium text-text">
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
