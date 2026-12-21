import { useQuery } from '@tanstack/react-query';
import { inboxApi } from '@/features/inbox/api/inbox-api';
import { wsKeys } from '@/shared/query/keys';

/** 미해결 수(종 배지 · `미해결 n` 탭). 읽기 전이면 0 */
export function useInboxCount(ws: string): number {
  const query = useQuery({
    queryKey: wsKeys.inboxCount(ws),
    queryFn: () => inboxApi.count(ws),
  });
  return query.data?.open ?? 0;
}
