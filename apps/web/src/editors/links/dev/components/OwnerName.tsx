import type { DevLinkAssignee } from '@/editors/links/dev/lib/dev-link-assignee';
import { Avatar } from '@/ui';

export const NO_OWNER_LABEL = '담당 없음';
const AVATAR_SIZE = 20;

/** 개발 담당 아바타 + 이름. 없으면 "담당 없음", 받기 전이면 비워 둔다 */
export function OwnerName({
  assignee,
}: {
  assignee: DevLinkAssignee | null | undefined;
}) {
  if (assignee === undefined) {
    return null;
  }
  return assignee ? (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <Avatar aria-hidden name={assignee.name} size={AVATAR_SIZE} />
      <span className="truncate">{assignee.name}</span>
    </span>
  ) : (
    <span className="text-text-placeholder">{NO_OWNER_LABEL}</span>
  );
}
