import {
  QueryClient,
  type QueryKey,
  useQueryClient,
} from '@tanstack/react-query';
import { useCallback } from 'react';

/** 실패는 화면이 바로 보여 준다(자체 훅 때와 같게 재시도하지 않음). 최신화는 SSE 무효화가 맡는다(ST-5) */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
}

/** 쓰기 성공 뒤 관련 키 앞부분을 무효화한다 (ST-3) */
export function useInvalidate(): (queryKey: QueryKey) => void {
  const client = useQueryClient();
  return useCallback(
    (queryKey: QueryKey) => void client.invalidateQueries({ queryKey }),
    [client],
  );
}
