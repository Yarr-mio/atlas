import type { QaBugDetail } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { QaBugAssignMenu } from '@/features/qa/components/QaBugAssignMenu';
import { QaBugProp } from '@/features/qa/components/QaBugProp';
import { QaBugTopProps } from '@/features/qa/components/QaBugTopProps';
import { bugAssignable, bugReadOnly } from '@/features/qa/lib/bug-work';
import { qaCaseChipLabel, tcLinkOf } from '@/features/qa/lib/bug-tc-link';
import { useQaBugAssignees } from '@/features/qa/hooks/use-qa-bug-detail';
import { Avatar } from '@/ui';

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
      <QaBugTopProps
        item={item}
        scope={{ ws, projectKey, projectId, bugId: item.id }}
      />
      <QaBugProp label="보고">
        <Person name={item.createdBy.name} />
      </QaBugProp>
      <QaBugProp label="담당 개발자">
        {canAssign ? (
          <QaBugAssignMenu
            items={options.data?.items ?? []}
            onPick={onAssign}
          />
        ) : (
          <Person name={item.assignee?.name} />
        )}
      </QaBugProp>
      <QaBugProp label="지정한 사람">
        <Person name={item.assignedBy?.name} />
      </QaBugProp>
      <QaBugProp label="QA 건">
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
      </QaBugProp>
    </div>
  );
}
