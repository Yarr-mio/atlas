import type { QueryClient, QueryKey } from '@tanstack/react-query';

const PENDING = 'pending';

/** 그 키의 mutation 가운데 아직 끝나지 않은 것들의 변수(누른 순서). 다시 읽은 목록에 덮을 때 쓴다 */
export const pendingVariables = <T>(
  client: QueryClient,
  mutationKey: QueryKey,
): T[] =>
  client
    .getMutationCache()
    .findAll({ mutationKey, exact: true, status: PENDING })
    .map(({ state }) => state.variables as T);
