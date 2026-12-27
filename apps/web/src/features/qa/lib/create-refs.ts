import {
  QA_CASE_REF_MAX,
  QA_CASE_REFS_MAX,
  type LinkTarget,
} from '@polaris/schema';

export const QA_REF_KIND = {
  doc: 'doc',
  branch: 'branch',
  /** 원래 문서나 브랜치의 id가 없는 저장된 이름 */
  saved: 'saved',
} as const;
export type QaRefKind = (typeof QA_REF_KIND)[keyof typeof QA_REF_KIND];

export interface QaRefPick {
  kind: QaRefKind;
  id: string;
  label: string;
  branchId?: string;
}

/** 만들기 refs에 넣을 이름이며 상한을 넘으면 자름 */
export function refLabels(picks: readonly QaRefPick[]): string[] {
  const labels: string[] = [];
  for (const pick of picks) {
    const label = pick.label.trim().slice(0, QA_CASE_REF_MAX);
    if (label !== '' && !labels.includes(label)) {
      labels.push(label);
    }
    if (labels.length === QA_CASE_REFS_MAX) {
      break;
    }
  }
  return labels;
}

/** 이미 고른 항목이거나 저장된 이름과 같은 후보 */
export function refPicked(
  picks: readonly QaRefPick[],
  candidate: QaRefPick,
): boolean {
  const [label] = refLabels([candidate]);
  return picks.some((pick) =>
    pick.kind === QA_REF_KIND.saved
      ? pick.label === label
      : pick.id === candidate.id && pick.kind === candidate.kind,
  );
}

/** 기획 항목 표시 이름 */
export function targetLabel(target: LinkTarget): string {
  if (target.code && target.label) {
    return `${target.code} · ${target.label}`;
  }
  return target.label || target.code || '이름 없음';
}
