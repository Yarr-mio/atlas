import { Me } from '@polaris/schema';
import { queryOptions } from '@tanstack/react-query';
import { apiRequest } from '@/shared/api-client';
import { meKeys } from '@/shared/query/keys';

/** 로그인한 사람(/me). 얼마나 오래 믿을지(staleTime)는 부르는 쪽이 정한다 */
export const meQuery = queryOptions({
  queryKey: meKeys.profile,
  queryFn: () => apiRequest('/me', Me),
});
