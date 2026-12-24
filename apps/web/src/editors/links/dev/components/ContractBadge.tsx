import type { ContractKind } from '@polaris/schema';
import { useDevLinks } from '@/editors/links/dev/hooks/dev-links-context';
import { CONTRACT_CHANGED_LABEL } from '@/editors/links/dev/lib/contract-labels';
import { Badge } from '@/ui';

/** "API가 바뀜" · "테이블이 바뀜"(CD-9) */
export function ContractBadge({ kind }: { kind: ContractKind }) {
  return <Badge tone="warning">{CONTRACT_CHANGED_LABEL[kind]}</Badge>;
}

/** 요구사항 행 `기능` 칸 아래의 배지(C01-1): 이은 것 중 바뀐 종류마다 하나. 없으면 그리지 않는다 */
export function ContractBadges({ itemKey }: { itemKey: string }) {
  const contracts = useDevLinks()?.itemOf(itemKey).contracts ?? [];
  const kinds = new Set(
    contracts.flatMap(({ review }) => review?.changed.kind ?? []),
  );
  return kinds.size === 0 ? null : (
    <ul aria-label="바뀐 API · 테이블" className="mt-1.5 flex flex-wrap gap-1">
      {[...kinds].map((kind) => (
        <li key={kind} className="flex">
          <ContractBadge kind={kind} />
        </li>
      ))}
    </ul>
  );
}
