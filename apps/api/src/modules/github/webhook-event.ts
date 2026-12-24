import { PullRequestState } from '@polaris/schema';
import { z } from 'zod';
import {
  GitHubId,
  GitHubPullRequestData,
} from '@/modules/github/github-pull-request.ts';
import type { SavedPullRequest } from '@/modules/github/pull-request-store.ts';

/** 다루는 이벤트(`X-GitHub-Event`). 나머지는 받기만 하고 아무것도 하지 않는다 */
export const WebhookEventName = {
  PullRequest: 'pull_request',
  Create: 'create',
  Installation: 'installation',
  InstallationRepositories: 'installation_repositories',
} as const;

const Installation = z.object({ id: GitHubId });
const Repository = z.object({ id: GitHubId });

export const PullRequestEvent = z.object({
  action: z.string(),
  installation: Installation,
  repository: Repository,
  pull_request: GitHubPullRequestData,
});
export type PullRequestEvent = z.infer<typeof PullRequestEvent>;

export const CreateEvent = z.object({
  ref: z.string(),
  ref_type: z.string(),
  installation: Installation,
  repository: Repository,
});
export type CreateEvent = z.infer<typeof CreateEvent>;

export const InstallationEvent = z.object({
  action: z.string(),
  installation: Installation,
});
export type InstallationEvent = z.infer<typeof InstallationEvent>;

export const InstallationRepositoriesEvent = z.object({
  action: z.string(),
  installation: Installation,
  repository_selection: z.enum(['all', 'selected']),
  repositories_removed: z.array(z.object({ id: GitHubId })),
});
export type InstallationRepositoriesEvent = z.infer<
  typeof InstallationRepositoriesEvent
>;

export const BRANCH_REF_TYPE = 'branch';
export const REPOSITORIES_REMOVED_ACTION = 'removed';

/** App 해제 · 일시 중지. 둘 다 이벤트와 읽기 권한이 끊긴다 */
const INSTALLATION_ENDED_ACTIONS: ReadonlySet<string> = new Set([
  'deleted',
  'suspend',
]);

export function endsInstallation(action: string): boolean {
  return INSTALLATION_ENDED_ACTIONS.has(action);
}

const OPENED_ACTIONS: ReadonlySet<string> = new Set([
  'opened',
  'reopened',
  'ready_for_review',
]);
const CLOSED_ACTION = 'closed';

/** 이슈 상태를 옮길 만한 PR의 순간 */
export const PullRequestMoment = {
  Opened: 'opened',
  Merged: 'merged',
} as const;
export type PullRequestMoment =
  (typeof PullRequestMoment)[keyof typeof PullRequestMoment];

function became(
  { before, current }: SavedPullRequest,
  state: PullRequestState,
): boolean {
  return current === state && before !== null && before !== state;
}

/**
 * 저장한 뒤의 상태로 판정한다. 늦게 온 옛 이벤트(머지된 뒤의 opened 등)는 지금 상태가 달라 아무 순간도 아니고,
 * 제목 수정 · 커밋 추가처럼 상태가 그대로인 이벤트는 사람이 되돌린 이슈를 다시 밀지 않는다
 */
export function pullRequestMoment(
  action: string,
  saved: SavedPullRequest,
): PullRequestMoment | null {
  const { current } = saved;
  const { open, merged } = PullRequestState.enum;
  if (current === open && (OPENED_ACTIONS.has(action) || became(saved, open))) {
    return PullRequestMoment.Opened;
  }
  if (
    current === merged &&
    (action === CLOSED_ACTION || became(saved, merged))
  ) {
    return PullRequestMoment.Merged;
  }
  return null;
}
