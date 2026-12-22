import type { IssueList, IssueSummary } from '@polaris/schema';

/**
 * 커서로 받은 쪽들을 한 목록으로. 커서가 건너뛴 개수라 "더 불러오기" 전에 다른 이슈가 고쳐지면
 * 다음 쪽에 같은 이슈가 또 올 수 있어, 처음 온 것 하나만 둔다(#309 리뷰 권함)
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
