import type { QaBugDetail } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { QaBugAssignMenu } from '@/features/qa/components/QaBugAssignMenu';
import {
  QA_BUG_ENV_LABEL,
  QA_BUG_PART_LABEL,
  QA_BUG_SEVERITY_LABEL,
  QA_BUG_SEVERITY_TONE,
  QA_BUG_STATUS_LABEL,
  QA_BUG_STATUS_TONE,
} from '@/features/qa/lib/bug-labels';
import { bugAssignable, bugReadOnly } from '@/features/qa/lib/bug-work';
import { qaCaseChipLabel, tcLinkOf } from '@/features/qa/lib/bug-tc-link';
import { useQaBugAssignees } from '@/features/qa/hooks/use-qa-bug-detail';
import { Avatar, Badge } from '@/ui';

function Prop({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[84px_1fr] items-center gap-2">
      <p className="text-body-sm text-text-secondary">{label}</p>
      <div className="min-w-0 text-body-sm text-text">{children}</div>
    </div>
  );
}

function Person({ name }: { name: string | undefined }) {
  if (!name) {
    return <span className="text-text-tertiary">없음</span>;
  }
  return (
    <span className="inline-flex items-center gap-2">
      <Avatar aria-hidden name={name} size={20} />
      {name}
    </span>
  );
}

function TopProps({ item }: { item: QaBugDetail }) {
  return (
    <>
      <Prop label="상태">
        <Badge tone={QA_BUG_STATUS_TONE[item.status]}>
          {QA_BUG_STATUS_LABEL[item.status]}
        </Badge>
      </Prop>
      <Prop label="심각도">
        {item.severity && (
          <Badge tone={QA_BUG_SEVERITY_TONE[item.severity]}>
            {QA_BUG_SEVERITY_LABEL[item.severity]}
          </Badge>
        )}
      </Prop>
      <Prop label="기능 영역">{item.featureArea ?? ''}</Prop>
      <Prop label="발생 환경">
        {item.environment && (
          <Badge tone="neutral">{QA_BUG_ENV_LABEL[item.environment]}</Badge>
        )}
      </Prop>
      <Prop label="담당 파트">
        {item.ownerPart ? QA_BUG_PART_LABEL[item.ownerPart] : ''}
      </Prop>
    </>
  );
}

export function QaBugDetailProps({
  item,
  ws,
  projectKey,
  projectId,
  onAssign,
}: {
  item: QaBugDetail;
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  onAssign: (userId: string) => void;
}) {
  const canAssign =
    !bugReadOnly(item) && item.assignee === null && bugAssignable(item.status);
  const options = useQaBugAssignees(ws, projectKey, projectId, canAssign);
  const tc = tcLinkOf(item);
  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <TopProps item={item} />
      <Prop label="보고">
        <Person name={item.createdBy.name} />
      </Prop>
      <Prop label="담당 개발자">
        {canAssign ? (
          <QaBugAssignMenu
            items={options.data?.items ?? []}
            onPick={onAssign}
          />
        ) : (
          <Person name={item.assignee?.name} />
        )}
      </Prop>
      <Prop label="지정한 사람">
        <Person name={item.assignedBy?.name} />
      </Prop>
      <Prop label="QA 건">
        {item.qaCaseKey ? (
          <Link
            to="/w/$ws/p/$projectKey/qa/$qaKey"
            params={{ ws, projectKey, qaKey: item.qaCaseKey }}
            search={tc ? { sheet: tc.sheetId, row: tc.rowId } : {}}
            className="text-text-accent"
          >
            {qaCaseChipLabel(item)}
          </Link>
        ) : (
          ''
        )}
      </Prop>
    </div>
  );
}
