import type { DocumentProposalItem } from '@polaris/schema';
import { ProposalChangeRow } from '@/features/proposals/components/ProposalChangeRow';

/** 제안 변경 항목별 대상 이름 · 전/후 값 목록 (W14-05 #9). 누르면 전체 내용을 펼친다 */
export function ProposalChangeList({
  proposalId,
  changes,
}: {
  proposalId: string;
  changes: DocumentProposalItem['changes'];
}) {
  return (
    <ul
      aria-label="변경 목록"
      className="-m-1 flex min-h-0 flex-col gap-2 overflow-y-auto p-1 max-md:overflow-visible"
    >
      {changes.map((change, index) => (
        <ProposalChangeRow key={`${proposalId}-${index}`} change={change} />
      ))}
    </ul>
  );
}
