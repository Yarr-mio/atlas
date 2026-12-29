import type { DocumentProposalChangeSummary } from '@polaris/schema';
import { clipSummary } from '@/modules/planning-proposal/planning-summary-text.ts';

/** 제안된 항목이 문서에 없다고 다시 만들면 같은 내용이 둘이 되고 제안끼리 충돌한다(#518) */
export const PROPOSAL_NOTICE =
  '제안한 변경은 사용자가 수락하기 전까지 문서에 없습니다. 문서에서 보이지 않아도 같은 항목을 다시 만들지 말고, 사용자에게 제안 검토를 요청하세요. applied에 있는 변경은 이미 문서에 반영됐습니다.';

const TITLE_SEPARATOR = ' · ';

/**
 * 요청의 일부만 제안이 됐을 때의 제목: 실제로 제안된 변경을 앞에, 요청 제목을 뒤에 적는다.
 * 요청 제목만 두면 이미 반영된 변경까지 검토하는 것처럼 보인다. 대상이 많으면 이름이 길어져 줄인다
 */
export function partialProposalTitle(
  requested: string,
  changes: readonly DocumentProposalChangeSummary[],
): string {
  const [first] = changes;
  if (!first) {
    return requested;
  }
  const name = [first.label, first.targetLabel]
    .filter((text) => text !== undefined)
    .join(TITLE_SEPARATOR);
  const rest = changes.length - 1;
  return `${clipSummary(name) ?? name}${rest > 0 ? ` 외 ${rest}건` : ''} (요청: ${requested})`;
}
