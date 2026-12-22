import { TimelineComposer } from '@/features/issues/detail/timeline/components/TimelineComposer';
import { TimelineEntryView } from '@/features/issues/detail/timeline/components/entry-views';
import type { ComposerKind } from '@/features/issues/detail/timeline/components/composer-kinds';
import { useIssueTimeline } from '@/features/issues/detail/timeline/hooks/use-issue-timeline';
import type { IssueTarget } from '@/features/issues/lib/links';

const TITLE = '진행 기록';
const EMPTY = '아직 기록이나 댓글이 없습니다.';
const LOAD_FAILED = '기록을 불러오지 못했습니다.';

export interface IssueTimelineProps {
  issue: IssueTarget;
  /** 입력칸 종류(첫 종류가 기본값) */
  kinds: readonly ComposerKind[];
  /** 주소 `?entry=`로 연 항목 id */
  focusEntry?: string;
}

/** E04 "진행 기록": 진행 기록과 댓글을 오래된 것부터 한 줄씩, 그 아래 입력칸 */
export function IssueTimeline({
  issue,
  kinds,
  focusEntry,
}: IssueTimelineProps) {
  const { data, isError } = useIssueTimeline(issue);
  const items = data?.items ?? [];
  return (
    <section aria-label={TITLE} className="flex flex-col gap-3">
      <h2 className="text-h3 font-semibold text-text">{TITLE}</h2>
      {isError && (
        <p role="alert" className="text-body-sm text-text-danger">
          {LOAD_FAILED}
        </p>
      )}
      {data && items.length === 0 && (
        <p className="text-body-sm text-text-tertiary">{EMPTY}</p>
      )}
      {items.length > 0 && (
        <ol aria-label="타임라인" className="flex flex-col">
          {items.map((entry) => (
            <TimelineEntryView
              key={`${entry.type}-${entry.id}`}
              entry={entry}
              issue={issue}
              focused={entry.id === focusEntry}
            />
          ))}
        </ol>
      )}
      <TimelineComposer issue={issue} kinds={kinds} />
    </section>
  );
}
