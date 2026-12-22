import { useQuery } from '@tanstack/react-query';
import { timelineApi } from '@/features/issues/detail/timeline/api/timeline-api';
import type { IssueTarget } from '@/features/issues/lib/links';
import { wsKeys } from '@/shared/query/keys';

/** 타임라인 항목(오래된 것부터). SSE issue가 wsKeys.issues 아래를 무효화한다 */
export function useIssueTimeline(target: IssueTarget) {
  return useQuery({
    queryKey: wsKeys.issueTimeline(target.ws, target.projectKey, target.number),
    queryFn: () => timelineApi.list(target),
  });
}

/** 항목을 쓴 · 고친 · 지운 뒤 타임라인 다시 읽기 */
export function timelineKey(target: IssueTarget) {
  return wsKeys.issueTimeline(target.ws, target.projectKey, target.number);
}
