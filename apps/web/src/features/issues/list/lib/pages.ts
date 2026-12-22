import type { IssueList, IssueSummary } from '@polaris/schema';

/**
 * 커서로 받은 쪽들을 한 목록으로. 이미 받은 이슈의 정렬 값이 뒤로 옮겨지면(우선순위를 낮춤 등)
 * 다음 쪽에 또 올 수 있어, 처음 온 것 하나만 둔다(#309 리뷰 권함)
 */
export function pagedIssues(
  pages: readonly IssueList[] | undefined,
): IssueSummary[] {
  const seen = new Set<string>();
  return (pages ?? [])
    .flatMap(({ items }) => items)
    .filter(({ id }) => {
      if (seen.has(id)) {
        return false;
      }
      seen.add(id);
      return true;
    });
}
