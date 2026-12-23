import type { DevDocTree } from '@polaris/schema';
import { useQuery } from '@tanstack/react-query';
import { devLinkApi } from '@/editors/links/dev/api/dev-link-api';
import {
  type DevDocOption,
  devDocOptions,
} from '@/editors/links/dev/lib/dev-doc-options';
import type { LinkProject } from '@/editors/links/hooks/link-scope';
import { wsKeys } from '@/shared/query/keys';

/** 프로젝트의 개발 문서. 사이드바 트리와 같은 키라 한 번만 받고 SSE dev_doc가 무효화한다. 받기 전이면 undefined */
export function useDevDocOptions(
  { ws, projectKey }: LinkProject,
  enabled = true,
): DevDocOption[] | undefined {
  const { data } = useQuery({
    queryKey: wsKeys.devDocTree(ws, projectKey),
    queryFn: () => devLinkApi.tree(ws, projectKey),
    select: selectOptions,
    enabled,
  });
  return data;
}

/** select는 같은 함수여야 다시 계산하지 않는다 */
const selectOptions = (tree: DevDocTree) => devDocOptions(tree);
