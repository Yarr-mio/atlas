import type { CreateIssueInput, IssueDetail } from '@polaris/schema';
import { useMutation, useQuery } from '@tanstack/react-query';
import { issueApi } from '@/features/issues/api/api';
import { detailApi } from '@/features/issues/detail/api/detail-api';
import type { PendingLink } from '@/features/issues/lib/new-issue-form';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';

const PARENT_OPTIONS = 'parent-options';

export function useIssue(ws: string, projectKey: string, number: number) {
  return useQuery({
    queryKey: wsKeys.issue(ws, projectKey, number),
    queryFn: () => issueApi.get(ws, projectKey, number),
    retry: false,
  });
}

export function useLabels(ws: string, projectKey: string) {
  return useQuery({
    queryKey: wsKeys.labels(ws, projectKey),
    queryFn: () => issueApi.labels(ws, projectKey),
  });
}

/** 상위 이슈 후보: 상위가 없는 이슈만(서버가 거른다) */
export function useParentOptions(ws: string, projectKey: string) {
  return useQuery({
    queryKey: wsKeys.issueList(ws, projectKey, PARENT_OPTIONS),
    queryFn: () => issueApi.parentOptions(ws, projectKey),
    select: (list) => list.items,
  });
}

export interface NewIssue {
  input: CreateIssueInput;
  /** 만든 뒤 이을 것 */
  links: readonly PendingLink[];
}

export interface CreatedIssue {
  issue: IssueDetail;
  /** 이슈는 만들었지만 잇지 못한 것의 이름 */
  failedLinks: string[];
}

/** 이슈를 만들고 고른 것을 고른 순서대로 잇는다. 잇기가 실패해도 이슈는 남으므로 이름만 모아 돌려준다 */
async function createWithLinks(
  ws: string,
  projectKey: string,
  { input, links }: NewIssue,
): Promise<CreatedIssue> {
  const issue = await issueApi.create(ws, projectKey, input);
  const target = { ws, projectKey, number: issue.number };
  const failedLinks: string[] = [];
  for (const link of links) {
    try {
      await detailApi.addLink(target, { target: link.target });
    } catch {
      failedLinks.push(link.label);
    }
  }
  return { issue, failedLinks };
}

export function useCreateIssue(ws: string, projectKey: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (issue: NewIssue) => createWithLinks(ws, projectKey, issue),
    onSuccess: () => invalidate(wsKeys.issues(ws)),
  });
}
