import { ContractBadges } from '@/editors/links/dev/components/ContractBadge';
import { OwnerName } from '@/editors/links/dev/components/OwnerName';
import { StatusChips } from '@/editors/links/dev/components/StatusChips';
import { useDevLinks } from '@/editors/links/dev/hooks/dev-links-context';

/** 요구사항 행 `기능` 칸 아래(C01-1): 개발 담당 · 개발 문서 상태별 개수 · 이은 API · 테이블이 바뀌면 배지(CD-9). 지정 · 연결은 연결 패널에서 한다 */
export function DevCellSummary({ itemKey }: { itemKey: string }) {
  const dev = useDevLinks();
  if (!dev) {
    return null;
  }
  const { assignee, docs, contracts } = dev.itemOf(itemKey);
  return (
    <div
      role="group"
      aria-label="개발"
      className="mt-1.5 flex flex-col items-start gap-1.5 text-caption text-text-tertiary"
    >
      <OwnerName assignee={assignee} />
      <StatusChips docs={docs} />
      <ContractBadges rows={contracts} />
    </div>
  );
}
