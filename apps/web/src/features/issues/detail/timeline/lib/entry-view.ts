import type { IssueTimelineEntry } from '@polaris/schema';
import type { IssueTarget } from '@/features/issues/lib/links';

/** 항목 종류 하나를 그리는 컴포넌트가 받는 것 */
export interface EntryViewProps<E extends IssueTimelineEntry> {
  entry: E;
  issue: IssueTarget;
  /** 주소 `?entry=`로 연 항목 */
  focused: boolean;
}
