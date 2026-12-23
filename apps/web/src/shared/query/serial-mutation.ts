import type { QueryClient, QueryKey } from '@tanstack/react-query';

/**
 * 같은 값을 잇달아 저장하는 mutation 설정: 누른 순서대로 하나씩 보내고(응답 순서가 뒤바뀌지 않게),
 * isLast로 뒤에 기다리는 저장이 없는지 본다(있으면 응답이 미리 반영한 값을 되돌리지 않게 넘긴다)
 */
export function serialMutation(client: QueryClient, key: QueryKey) {
  return {
    options: { mutationKey: key, scope: { id: JSON.stringify(key) } },
    isLast: () => client.isMutating({ mutationKey: key, exact: true }) <= 1,
  };
}
