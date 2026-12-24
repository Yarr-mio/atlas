import type { ApiEndpointView } from '@polaris/doc-model';

export const NO_TAG = '태그 없음';

export interface EndpointGroup {
  /** 태그가 하나도 없는 문서면 null(제목을 보이지 않는다) */
  readonly tag: string | null;
  readonly endpoints: readonly ApiEndpointView[];
}

/** 태그별 목록(D12). 태그는 처음 나온 순서, 태그가 여럿이면 묶음마다 보이고, 태그 없는 것은 끝에 모은다 */
export function endpointGroups(
  endpoints: readonly ApiEndpointView[],
): EndpointGroup[] {
  const groups = new Map<string, ApiEndpointView[]>();
  const untagged: ApiEndpointView[] = [];
  for (const endpoint of endpoints) {
    if (endpoint.tags.length === 0) {
      untagged.push(endpoint);
    }
    for (const tag of endpoint.tags) {
      const group = groups.get(tag) ?? [];
      group.push(endpoint);
      groups.set(tag, group);
    }
  }
  const tagged = [...groups].map(([tag, items]) => ({ tag, endpoints: items }));
  return untagged.length === 0
    ? tagged
    : [
        ...tagged,
        { tag: tagged.length === 0 ? null : NO_TAG, endpoints: untagged },
      ];
}

/** 문서에서 쓰는 태그, 처음 나온 순서 */
export function tagsOf(endpoints: readonly ApiEndpointView[]): string[] {
  return [...new Set(endpoints.flatMap(({ tags }) => tags))];
}
