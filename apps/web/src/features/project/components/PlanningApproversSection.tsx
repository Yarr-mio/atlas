import type { Member, PlanningApprover, Project } from '@polaris/schema';
import { Plus } from 'lucide-react';
import { projectApi } from '@/features/project/api/api';
import { usePlanningApprovers } from '@/features/project/hooks/use-projects';
import { useMembers } from '@/features/workspace-settings';
import { wsKeys } from '@/shared/query/keys';
import { useInvalidate } from '@/shared/query/query-client';
import { useAction } from '@/shared/use-action';
import { Avatar, Button, Card, Menu, MenuItem } from '@/ui';

const ADD_LABEL = '승인자 추가';
const EMPTY =
  '아직 승인자가 없습니다. 승인자만 기획 문서 버전을 승인할 수 있습니다.';
const NO_CANDIDATE = '더할 팀원이 없습니다';

function AddApproverMenu({
  candidates,
  disabled,
  onAdd,
}: {
  candidates: readonly Member[];
  disabled: boolean;
  onAdd: (userId: string) => void;
}) {
  return (
    <Menu
      label={ADD_LABEL}
      trigger={(props) => (
        <Button variant="secondary" size="sm" disabled={disabled} {...props}>
          <Plus aria-hidden />
          {ADD_LABEL}
        </Button>
      )}
    >
      {candidates.length === 0 ? (
        <MenuItem disabled onSelect={() => undefined}>
          {NO_CANDIDATE}
        </MenuItem>
      ) : (
        candidates.map((member) => (
          <MenuItem
            key={member.userId}
            icon={<Avatar aria-hidden name={member.name} size={20} />}
            onSelect={() => onAdd(member.userId)}
          >
            {member.name}
          </MenuItem>
        ))
      )}
    </Menu>
  );
}

function ApproverRow({
  approver,
  disabled,
  onRemove,
}: {
  approver: PlanningApprover;
  disabled: boolean;
  onRemove: () => void;
}) {
  return (
    <li className="flex items-center gap-2 py-1.5">
      <Avatar aria-hidden name={approver.name} size={24} />
      <span className="flex-1 text-body text-text">{approver.name}</span>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${approver.name} 승인자에서 빼기`}
        disabled={disabled}
        onClick={onRemove}
      >
        빼기
      </Button>
    </li>
  );
}

/** F08 기획 문서 승인자(CD-31): 팀원 중에서 여러 명. 바꾸면 바로 저장하고 서버가 감사 로그에 남긴다 */
export function PlanningApproversSection({
  ws,
  project,
}: {
  ws: string;
  project: Project;
}) {
  const { data: approvers = [] } = usePlanningApprovers(ws, project.key);
  const { data: members } = useMembers(ws);
  const invalidate = useInvalidate();
  const action = useAction(() => invalidate(wsKeys.approvers(ws, project.key)));
  const approverIds = new Set(approvers.map(({ id }) => id));
  const candidates = (members?.items ?? []).filter(
    ({ userId }) => !approverIds.has(userId),
  );
  return (
    <Card
      title="기획 문서 승인자"
      action={
        <AddApproverMenu
          candidates={candidates}
          disabled={action.busy || !members}
          onAdd={(userId) =>
            void action.run(() =>
              projectApi.addApprover(ws, project.key, userId),
            )
          }
        />
      }
    >
      {approvers.length === 0 ? (
        <p className="text-body-sm text-text-tertiary">{EMPTY}</p>
      ) : (
        <ul aria-label="기획 문서 승인자" className="flex flex-col">
          {approvers.map((approver) => (
            <ApproverRow
              key={approver.id}
              approver={approver}
              disabled={action.busy}
              onRemove={() =>
                void action.run(() =>
                  projectApi.removeApprover(ws, project.key, approver.id),
                )
              }
            />
          ))}
        </ul>
      )}
      {action.message && (
        <p role="alert" className="text-caption text-text-danger">
          {action.message}
        </p>
      )}
    </Card>
  );
}
