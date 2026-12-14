import { LinkStatus } from '@polaris/schema';

export interface LinkReviewInput {
  acknowledgedHash: string | null;
}

export interface LinkTargetState {
  contentHash: string;
  deleted: boolean;
}

/** 재검토 판정(S-3): 대상이 없거나 지워지면 끊김, 확인값 ≠ 대상 content_hash면 재검토 필요 */
export function linkStatus(
  link: LinkReviewInput,
  target: LinkTargetState | null,
): LinkStatus {
  if (target === null || target.deleted) {
    return LinkStatus.enum.broken;
  }
  return link.acknowledgedHash === target.contentHash
    ? LinkStatus.enum.ok
    : LinkStatus.enum.needs_review;
}
