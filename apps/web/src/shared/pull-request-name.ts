import type { PullRequestSummary } from '@polaris/schema';

/** PR 링크에 보이는 글: 아는 PR이면 `org/api#42 채팅 재연결`, 모르면 `org/api#42` */
export function pullRequestName(
  reference: string,
  pullRequest: PullRequestSummary | null,
): string {
  return pullRequest === null ? reference : `${reference} ${pullRequest.title}`;
}
