import { useEffect } from 'react';
import { useMembers } from '@/features/workspace-settings';
import type { QaTcMentionMember } from '@/features/qa/lib/qa-tc-mention';

export function QaTcMentionMemberLoader({
  ws,
  onMembers,
}: {
  ws: string;
  onMembers: (members: readonly QaTcMentionMember[]) => void;
}) {
  const { data } = useMembers(ws);
  useEffect(() => {
    if (data) {
      onMembers(data.items);
    }
  }, [data, onMembers]);
  return null;
}
