import type { IssueCommentEntry } from '@polaris/schema';
import { CommentBody } from '@/features/comments';
import type { EntryViewProps } from '@/features/issues/detail/timeline/lib/entry-view';
import { TimelineItem } from '@/features/issues/detail/timeline/components/TimelineItem';

const KIND_LABEL = '댓글';
const EDITED = '수정됨';

/** 댓글 한 줄: `댓글` 배지 · 쓴 사람 · 시각("수정됨") · 글(멘션 강조) */
export function CommentEntry({
  entry,
  focused,
}: EntryViewProps<IssueCommentEntry>) {
  return (
    <TimelineItem
      kindLabel={KIND_LABEL}
      tone="neutral"
      actor={entry.author.name}
      meta={entry.editedAt === null ? undefined : EDITED}
      createdAt={entry.createdAt}
      focused={focused}
    >
      <CommentBody body={entry.body} />
    </TimelineItem>
  );
}
