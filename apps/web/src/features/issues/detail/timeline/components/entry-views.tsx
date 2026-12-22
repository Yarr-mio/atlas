import type {
  IssueTimelineEntry,
  IssueTimelineEntryKind,
} from '@polaris/schema';
import type { ComponentType } from 'react';
import { CommentEntry } from '@/features/issues/detail/timeline/components/CommentEntry';
import { StatusUpdateEntry } from '@/features/issues/detail/timeline/components/StatusUpdateEntry';
import type { EntryViewProps } from '@/features/issues/detail/timeline/lib/entry-view';

type EntryOf<K extends IssueTimelineEntryKind> = Extract<
  IssueTimelineEntry,
  { type: K }
>;

type EntryViews = {
  [K in IssueTimelineEntryKind]: ComponentType<EntryViewProps<EntryOf<K>>>;
};

/**
 * 항목 종류 → 그리는 컴포넌트. 스키마 IssueTimelineEntry에 종류를 더하면(W13-03 진행 기록) 여기에 빠진 칸이
 * 타입 오류가 되므로 같은 커밋에서 그 종류의 컴포넌트(TimelineItem으로 감싼다)를 넣는다
 */
export const ENTRY_VIEWS: EntryViews = {
  comment: CommentEntry,
  status_update: StatusUpdateEntry,
};

/** 항목 하나를 종류에 맞는 컴포넌트로 그린다 */
export function TimelineEntryView<K extends IssueTimelineEntryKind>({
  entry,
  ...rest
}: EntryViewProps<EntryOf<K>> & { entry: { type: K } }) {
  const View: ComponentType<EntryViewProps<EntryOf<K>>> =
    ENTRY_VIEWS[entry.type];
  return <View entry={entry} {...rest} />;
}
