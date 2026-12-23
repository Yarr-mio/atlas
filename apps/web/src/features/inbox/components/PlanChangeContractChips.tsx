import {
  planChangeContracts,
  type PlanChangeTarget,
} from '@/features/inbox/lib/plan-change';
import { Badge } from '@/ui';

/** 바뀐 FR · 화면에 이어진 엔드포인트 · 테이블 칩(CD-21). 없으면 그리지 않는다 */
export function PlanChangeContractChips({
  target,
}: {
  target: PlanChangeTarget;
}) {
  const rows = planChangeContracts(target);
  return rows.length === 0 ? null : (
    <ul aria-label="연결된 API · 테이블" className="flex flex-col gap-1">
      {rows.map(({ itemKey, source, contracts }) => (
        <li key={itemKey} className="flex flex-wrap items-center gap-1">
          {source !== null && (
            <span className="text-caption text-text-secondary">{source}</span>
          )}
          {contracts.map((contract) => (
            <Badge key={`${contract.documentId}:${contract.itemKey}`}>
              {contract.label}
            </Badge>
          ))}
        </li>
      ))}
    </ul>
  );
}
