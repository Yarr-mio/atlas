import {
  type IssueLink,
  IssueLinkKind,
  type IssuePriority,
  type IssueStatus,
  type LinkTarget,
  PLANNING_KIND_LABEL,
} from '@polaris/schema';
import type { BadgeTone } from '@/ui';

/** 상태 배지 색(G07): 진행 · 리뷰 · 완료만 색, 나머지는 회색 */
export const ISSUE_STATUS_TONE: Readonly<Record<IssueStatus, BadgeTone>> = {
  backlog: 'neutral',
  todo: 'neutral',
  in_progress: 'info',
  in_review: 'review',
  done: 'success',
  canceled: 'neutral',
};

/** 우선순위 배지 색: 긴급 · 높음만 색, 나머지는 회색 */
export const ISSUE_PRIORITY_TONE: Readonly<Record<IssuePriority, BadgeTone>> = {
  urgent: 'danger',
  high: 'warning',
  medium: 'neutral',
  low: 'neutral',
};

const NAME_SEPARATOR = ' · ';
const UNNAMED = '이름 없음';

/** 기획 연결 글(E04 · D01): `PRD FR-03 · 채팅 재연결` */
export function planningText({
  documentKind,
  code,
  label,
}: Pick<LinkTarget, 'documentKind' | 'code' | 'label'>): string {
  const name = [code ?? '', label].filter((part) => part !== '');
  const kind = PLANNING_KIND_LABEL[documentKind];
  return name.length === 0
    ? `${kind} ${UNNAMED}`
    : `${kind} ${name.join(NAME_SEPARATOR)}`;
}

export type LinkOf<K extends IssueLink['kind']> = Extract<
  IssueLink,
  { kind: K }
>;

/** 연결 목록에서 한 종류만 */
export function linksOf<K extends IssueLink['kind']>(
  links: readonly IssueLink[],
  ...kinds: K[]
): LinkOf<K>[] {
  return links.filter((link): link is LinkOf<K> =>
    (kinds as string[]).includes(link.kind),
  );
}

export const GITHUB_LINK_KINDS = [
  IssueLinkKind.enum.github_pr,
  IssueLinkKind.enum.github_issue,
] as const;
