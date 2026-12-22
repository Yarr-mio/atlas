import { QaTcResult, type QaTcColumn, type QaTcRow } from '@polaris/schema';
import { qaTcRowOutcome } from '@/features/qa/lib/qa-tc-row-result';
import { QA_TC_RESULT_LABEL } from '@/features/qa/lib/qa-tc-view';
import { Badge } from '@/ui';

/** 행 이름 옆 성공 실패 라벨 */
export function QaTcOutcomeBadge({
  row,
  columns,
}: {
  row: QaTcRow;
  columns: readonly QaTcColumn[];
}) {
  const outcome = qaTcRowOutcome(row, columns);
  if (outcome !== QaTcResult.enum.pass && outcome !== QaTcResult.enum.fail) {
    return null;
  }
  return (
    <Badge
      tone={outcome === QaTcResult.enum.fail ? 'danger' : 'success'}
      className="ml-1 shrink-0"
    >
      {QA_TC_RESULT_LABEL[outcome]}
    </Badge>
  );
}
