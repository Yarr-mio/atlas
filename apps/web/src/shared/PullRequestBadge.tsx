import type { PullRequestState } from '@polaris/schema';
import { Badge, type BadgeTone } from '@/ui';

const STATE: Readonly<
  Record<PullRequestState, { label: string; tone: BadgeTone }>
> = {
  open: { label: '열림', tone: 'success' },
  draft: { label: '초안', tone: 'neutral' },
  merged: { label: '머지됨', tone: 'review' },
  closed: { label: '닫힘', tone: 'danger' },
};

/** GitHub PR의 지금 상태(개발 문서 PR 줄 · 이슈 PR 링크) */
export function PullRequestBadge({ state }: { state: PullRequestState }) {
  const { label, tone } = STATE[state];
  return (
    <Badge tone={tone} dot>
      {label}
    </Badge>
  );
}
