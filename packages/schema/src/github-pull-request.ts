import { z } from 'zod';

/** GitHub PR 상태. 초안은 열린 PR 중 아직 리뷰를 청하지 않은 것 */
export const PullRequestState = z.enum(['open', 'draft', 'merged', 'closed']);
export type PullRequestState = z.infer<typeof PullRequestState>;

/** GitHub App으로 읽은 PR의 지금 상태(W15). 개발 문서 · 이슈가 같은 저장값을 읽는다 */
export const PullRequestSummary = z.object({
  state: PullRequestState,
  title: z.string(),
});
export type PullRequestSummary = z.infer<typeof PullRequestSummary>;
