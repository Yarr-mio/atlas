import {
  type IssueStatusUpdateEntry,
  STATUS_UPDATE_KIND_LABEL,
  StatusUpdateKind,
} from '@polaris/schema';
import { TimelineItem } from '@/features/issues/detail/timeline/components/TimelineItem';
import type { EntryViewProps } from '@/features/issues/detail/timeline/lib/entry-view';
import { KIND_TONE, StatusUpdateContent } from '@/features/issues/progress';

const VIA_AGENT = 'via 에이전트';
const SYSTEM_ACTOR = '시스템';
/** system 기록은 GitHub 이벤트로만 남는다 */
const GITHUB = 'GitHub';

/** 진행 기록 한 줄(E04): 종류 배지 · 누가 · via 에이전트 · 언제, 요약(인계면 세부까지) */
export function StatusUpdateEntry({
  entry,
  issue,
  focused,
}: EntryViewProps<IssueStatusUpdateEntry>) {
  const fromGitHub = entry.kind === StatusUpdateKind.enum.system;
  return (
    <TimelineItem
      kindLabel={fromGitHub ? GITHUB : STATUS_UPDATE_KIND_LABEL[entry.kind]}
      tone={KIND_TONE[entry.kind]}
      actor={entry.actor?.name ?? (fromGitHub ? GITHUB : SYSTEM_ACTOR)}
      meta={entry.viaGrantId === null ? undefined : VIA_AGENT}
      createdAt={entry.createdAt}
      focused={focused}
    >
      <StatusUpdateContent target={issue} update={entry} />
    </TimelineItem>
  );
}
