import { useCallback } from 'react';
import { workspaceApi } from '@/features/workspace-settings/api';
import { MembersTable } from '@/features/workspace-settings/MembersTable';
import { useAction } from '@/shared/use-action';
import { useResource } from '@/shared/use-resource';

export interface MembersSectionProps {
  ws: string;
  manageable: boolean;
}

/** F04 팀 설정 > 멤버 */
export function MembersSection({ ws, manageable }: MembersSectionProps) {
  const load = useCallback(() => workspaceApi.members(ws), [ws]);
  const members = useResource(load);
  const action = useAction(members.reload);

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
        onRemove={(userId) =>
          void action.run(() => workspaceApi.removeMember(ws, userId))
        }
      />
    </div>
  );
}
