import {
  PRD_COLUMN_LABELS,
  PRD_TABLE_COLUMNS,
  type PrdTableKey,
} from '@polaris/schema';
import { COLUMN_WIDTH } from '@/editors/prd/prd-table-config';
import { cx } from '@/ui';

/** 표 머리 행: 칸 이름(PRD-9). 행 삭제는 열 없이 행 위에 뜬다(W4-D4) */
export function PrdTableHead({ table }: { table: PrdTableKey }) {
  return (
    <thead className="bg-surface-subtle text-text-secondary">
      <tr className="border-b border-border">
        {PRD_TABLE_COLUMNS[table].map((column) => (
          <th
            key={column}
            scope="col"
            className={cx(
              'border-r border-border px-3 py-2 text-center font-medium last:border-r-0',
              COLUMN_WIDTH[column],
            )}
          >
            {PRD_COLUMN_LABELS[column]}
          </th>
        ))}
      </tr>
    </thead>
  );
}
