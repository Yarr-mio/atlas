import { PullRequestState } from '@polaris/schema';
import { z } from 'zod';

/** GitHub가 주는 id(JSON 숫자) → DB BigInt */
export const GitHubId = z
  .number()
  .int()
  .positive()
  .transform((id) => BigInt(id));

/** GitHub는 머지도 closed로 준다 */
const GitHubPullRequestStatus = z.enum(['open', 'closed']);

/** 웹훅 `pull_request` 객체와 REST PR 응답이 함께 갖는 칸 */
export const GitHubPullRequestData = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  state: GitHubPullRequestStatus,
  draft: z.boolean().default(false),
  merged_at: z.string().nullable(),
  updated_at: z.iso.datetime(),
  head: z.object({
    ref: z.string(),
    /** 포크가 지워졌으면 null */
    repo: z.object({ id: GitHubId }).nullable(),
  }),
  base: z.object({ repo: z.object({ id: GitHubId }) }),
});
export type GitHubPullRequestData = z.infer<typeof GitHubPullRequestData>;

/** 한 시점의 PR */
export interface PullRequestSnapshot {
  number: number;
  title: string;
  state: PullRequestState;
  /** 같은 레포의 브랜치 이름. 포크에서 온 PR이면 null */
  headRef: string | null;
  updatedAt: Date;
}

function stateOf(data: GitHubPullRequestData): PullRequestState {
  if (data.merged_at !== null) {
    return PullRequestState.enum.merged;
  }
  if (data.state === GitHubPullRequestStatus.enum.closed) {
    return PullRequestState.enum.closed;
  }
  return data.draft ? PullRequestState.enum.draft : PullRequestState.enum.open;
}

/**
 * 포크에서 온 PR은 브랜치 이름을 버린다. 공개 레포에서는 아무나 이슈 키가 든 이름으로 PR을 열 수 있어,
 * 이름만 보고 이슈를 이으면 팀 밖 사람이 이슈 상태를 바꾸게 된다
 */
export function toSnapshot(data: GitHubPullRequestData): PullRequestSnapshot {
  return {
    number: data.number,
    title: data.title,
    state: stateOf(data),
    headRef: data.head.repo?.id === data.base.repo.id ? data.head.ref : null,
    updatedAt: new Date(data.updated_at),
  };
}
