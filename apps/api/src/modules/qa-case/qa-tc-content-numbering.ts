import { renumberQaTcRows } from '@polaris/doc-model';
import type { QaTcSheet } from '@polaris/schema';

/** 내용 JSON의 행 번호 재배치 */
export function renumberContentRows(
  sheet: QaTcSheet,
  before: readonly { id: string; name: string }[],
): void {
  const changes = renumberQaTcRows(
    before,
    sheet.rows.map((row) => ({ id: row.id, name: row.name })),
  );
  for (const row of sheet.rows) {
    const name = changes.get(row.id);
    if (name !== undefined) {
      row.name = name;
    }
  }
}
