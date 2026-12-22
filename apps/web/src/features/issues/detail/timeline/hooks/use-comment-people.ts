import { useQuery } from '@tanstack/react-query';
import type { MentionMember } from '@/features/comments';
import { useMembers } from '@/features/workspace-settings';
import { meQuery } from '@/shared/query/me-query';

/** 멘션 후보(나를 뺀 팀원)와 나 */
export function useCommentPeople(ws: string): {
  members: MentionMember[];
  meId: string | null;
} {
  const members = useMembers(ws).data?.items ?? [];
  const meId = useQuery(meQuery).data?.id ?? null;
  return {
    members: members.filter(({ userId }) => userId !== meId),
    meId,
  };
}
