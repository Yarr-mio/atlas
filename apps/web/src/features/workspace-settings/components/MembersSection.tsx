import type { Member } from '@polaris/schema';
import { useCallback, useState } from 'react';
import { workspaceApi } from '@/features/workspace-settings/api/api';
import { MembersTable } from '@/features/workspace-settings/components/MembersTable';
import { useMembers } from '@/features/workspace-settings/api/queries';
import { RemoveMemberDialog } from '@/features/workspace-settings/components/RemoveMemberDialog';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';

export interface MembersSectionProps {
  ws: string;
  manageable: boolean;
}

/** F04 팀 설정 > 멤버. 내보내기는 확인 창을 거친다 */
export function MembersSection({ ws, manageable }: MembersSectionProps) {
  const members = useMembers(ws);
  const invalidate = useInvalidate();
  const reload = useCallback(
    () => invalidate(wsKeys.members(ws)),
    [invalidate, ws],
  );
  const action = useAction(reload);
  const [removing, setRemoving] = useState<Member>();
  const removed = useCallback(() => {
    setRemoving(undefined);
    reload();
  }, [reload]);
  const removal = useAction(removed);

  return (
    <div className="flex flex-col gap-3">
      {action.message && (
        <p role="alert" className="text-body-sm text-text-danger">
          {action.message}
        </p>
      )}
      <MembersTable
        members={members.data?.items ?? []}
        manageable={manageable}
        busy={action.busy}
        onChangeRole={(userId, role) =>
          void action.run(() => workspaceApi.changeRole(ws, userId, role))
        }
        onRemove={setRemoving}
      />
      <RemoveMemberDialog
        member={removing}
        busy={removal.busy}
        error={removal.message}
        onCancel={() => setRemoving(undefined)}
        onConfirm={(member) =>
          void removal.run(() => workspaceApi.removeMember(ws, member.userId))
        }
      />
    </div>
  );
}
