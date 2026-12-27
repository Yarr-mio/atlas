import type { QaBugDetail } from '@polaris/schema';
import { QaBugAssignMenu } from '@/features/qa/components/QaBugAssignMenu';
import {
  useAssignerActions,
  useQaBugAssignees,
} from '@/features/qa/hooks/use-qa-bug-detail';
import { bugReassignable } from '@/features/qa/lib/bug-work';

/** 속성 머리의 담당 바꾸기, 지금 담당을 뺀 팀원 목록 */
export function QaBugReassignMenu({
  item,
  ws,
  projectKey,
  projectId,
  pending,
}: {
  item: QaBugDetail;
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  pending: boolean;
}) {
  const shown = bugReassignable({
    status: item.status,
    assigneeId: item.assignee?.userId ?? null,
  });
  const options = useQaBugAssignees(ws, projectKey, projectId, shown);
  const { reassign } = useAssignerActions(ws, projectKey, projectId, item.id);
  if (!shown) {
    return null;
  }
  return (
    <QaBugAssignMenu
      items={(options.data?.items ?? []).filter(
        (option) => option.userId !== item.assignee?.userId,
      )}
      onPick={(assigneeId) => reassign.mutate({ assigneeId })}
      label="담당 바꾸기"
      button={{ size: 'sm', disabled: pending || reassign.isPending }}
    />
  );
}
