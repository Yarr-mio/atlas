import { skipToken, useQuery } from '@tanstack/react-query';
import { qaCaseApi } from '@/features/qa/api/api';
import { wsKeys } from '@/shared/query/keys';

/** 상세 키의 끝자리이며 SSE가 qa cases 앞부분을 무효화하므로 이 키도 함께 다시 읽힘 */
export function qaCaseSeqKey(seq: number): string {
  return `seq-${seq}`;
}

/** 프로젝트 안 QA 건 하나이며 주소의 번호 seq로 읽음 */
export function useQaCaseBySeq(
  ws: string,
  projectKey: string,
  projectId: string | undefined,
  seq: number,
) {
  return useQuery({
    queryKey: wsKeys.qaCase(ws, projectId ?? '', qaCaseSeqKey(seq)),
    queryFn:
      projectId === undefined
        ? skipToken
        : () => qaCaseApi.getBySeq(ws, projectKey, seq),
  });
}
