import type { IssueDetail } from '@polaris/schema';
import { useMutation } from '@tanstack/react-query';
import { issueApi } from '@/features/issues/api/api';
import { detailApi } from '@/features/issues/detail/api/detail-api';
import { useParentOptions } from '@/features/issues/hooks/use-issues';
import type { IssueTarget } from '@/features/issues/lib/links';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

/**
 * 상위 · 하위 이슈 줄의 후보와 `하위 이슈 연결`. 후보는 상위가 없는 이슈(서버가 거른다)에서 이 이슈를 뺀 것.
 * 하위로 이을 이슈는 그 이슈의 지금 version으로 상위를 이 이슈로 고친다
 */
export function useIssueTree(target: IssueTarget, issue: IssueDetail) {
  const invalidate = useInvalidate();
  const { data: candidates = [] } = useParentOptions(
    target.ws,
    target.projectKey,
  );
  const others = candidates.filter(({ number }) => number !== issue.number);
  const attach = useMutation({
    mutationFn: async (childNumber: number) => {
      const child = { ...target, number: childNumber };
      const { version } = await issueApi.get(
        target.ws,
        target.projectKey,
        childNumber,
      );
      return detailApi.update(child, { version, parentNumber: issue.number });
    },
    onSettled: () => invalidate(wsKeys.issues(target.ws)),
  });
  return {
    parents: others,
    children: others.filter(
      ({ number }) =>
        number !== issue.parent?.number &&
        !issue.children.some((child) => child.number === number),
    ),
    attach,
  };
}
