import type { SelectOption } from '@/ui';

export const DELETED_DOC = '삭제된 문서';

/** 고른 문서 중 후보에 없는 것(고른 뒤 휴지통으로 간 문서) */
export function deletedDocs(
  options: readonly SelectOption<string>[],
  docIds: readonly string[],
): string[] {
  const known = new Set(options.map(({ value }) => value));
  return docIds.filter((id) => !known.has(id));
}

/** 고르기 목록: 지워진 문서도 고른 동안은 맨 위에 남겨 뺄 수 있게 한다 */
export function relatedDocOptions(
  options: readonly SelectOption<string>[],
  docIds: readonly string[],
): SelectOption<string>[] {
  return [
    ...deletedDocs(options, docIds).map((value) => ({
      value,
      label: DELETED_DOC,
    })),
    ...options,
  ];
}
