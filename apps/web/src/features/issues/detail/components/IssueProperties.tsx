import {
  ISSUE_PRIORITY_LABEL,
  type IssueDetail,
  type IssueLink,
  IssueLinkKind,
  IssuePriority,
} from '@polaris/schema';
import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AssigneeEditor } from '@/features/dev-docs';
import { LabelPicker } from '@/features/issues/detail/components/LabelPicker';
import { LinkName } from '@/features/issues/detail/components/LinkName';
import {
  ChildrenRow,
  ParentRow,
} from '@/features/issues/detail/components/IssueTreeRows';
import { StatusPicker } from '@/features/issues/detail/components/StatusPicker';
import type { IssuePatch } from '@/features/issues/detail/hooks/use-issue-save';
import { useIssueTree } from '@/features/issues/detail/hooks/use-issue-tree';
import { useNewLabel } from '@/features/issues/detail/hooks/use-new-label';
import { linksOf } from '@/features/issues/detail/lib/issue-display';
import { useLabels } from '@/features/issues/hooks/use-issues';
import { issueLink, type IssueTarget } from '@/features/issues/lib/links';
import { Select } from '@/ui';

const ROW_CLASS =
  'grid min-h-8 grid-cols-[5.25rem_1fr] items-start gap-x-2 py-1 text-body-sm';
const NONE = '없음';
const PRIORITY_OPTIONS = IssuePriority.options.map((priority) => ({
  value: priority,
  label: ISSUE_PRIORITY_LABEL[priority],
}));

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={ROW_CLASS}>
      <span className="pt-0.5 text-text-tertiary">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** 연결 문서 · 기획 줄: 그 종류의 연결 이름들(없으면 "없음"). 고치기는 연결 탭 */
function LinkNames({
  target,
  links,
}: {
  target: IssueTarget;
  links: readonly IssueLink[];
}) {
  if (links.length === 0) {
    return <span className="text-text-tertiary">{NONE}</span>;
  }
  return (
    <ul className="flex flex-col gap-1">
      {links.map((link) => (
        <li key={link.id} className="min-w-0">
          <LinkName target={target} link={link} />
        </li>
      ))}
    </ul>
  );
}

export interface IssuePropertiesProps {
  target: IssueTarget;
  issue: IssueDetail;
  links: readonly IssueLink[];
  /** 속성 한 칸 저장(충돌이면 지금 값 위에 한 번 더) */
  onSave: (patch: IssuePatch) => void;
}

/** 상태(G07) · 담당 · 라벨 · 우선순위: 이슈 칸을 바로 고친다 */
function FieldRows({
  target,
  issue,
  onSave,
}: Omit<IssuePropertiesProps, 'links'>) {
  const { data: labels } = useLabels(target.ws, target.projectKey);
  const newLabel = useNewLabel(target);
  const labelIds = issue.labels.map(({ id }) => id);
  const assigneeIds = issue.assignees.map(({ userId }) => userId);
  return (
    <>
      <Row label="상태">
        <StatusPicker
          status={issue.status}
          blocked={issue.blocked}
          blockedReason={issue.blockedReason}
          onStatus={(status) => onSave({ status })}
          onBlocked={(blocked, blockedReason) =>
            onSave({ blocked, blockedReason })
          }
        />
      </Row>
      <Row label="담당">
        <AssigneeEditor
          ws={target.ws}
          people={issue.assignees}
          onAdd={(userId) => onSave({ assigneeIds: [...assigneeIds, userId] })}
          onRemove={(userId) =>
            onSave({ assigneeIds: assigneeIds.filter((id) => id !== userId) })
          }
        />
      </Row>
      <Row label="라벨">
        <LabelPicker
          labels={labels?.items ?? []}
          selected={issue.labels}
          busy={newLabel.isPending}
          onChange={(ids) => onSave({ labelIds: ids })}
          onCreate={async (name, color) => {
            const label = await newLabel.mutateAsync({ name, color });
            onSave({ labelIds: [...labelIds, label.id] });
          }}
        />
      </Row>
      <Row label="우선순위">
        <Select
          label="우선순위"
          hideLabel
          size="sm"
          className="w-fit"
          value={issue.priority}
          options={PRIORITY_OPTIONS}
          onChange={(priority) => onSave({ priority })}
        />
      </Row>
    </>
  );
}

/** 연결 문서 · 상위 · 하위 이슈 · 기획: 다른 것과의 관계 */
function RelationRows({ target, issue, links, onSave }: IssuePropertiesProps) {
  const navigate = useNavigate();
  const tree = useIssueTree(target, issue);
  return (
    <>
      <Row label="연결 문서">
        <LinkNames
          target={target}
          links={linksOf(links, IssueLinkKind.enum.dev_doc)}
        />
      </Row>
      <Row label="상위 이슈">
        <ParentRow
          issue={issue}
          candidates={tree.parents}
          onChange={(parentNumber) => onSave({ parentNumber })}
        />
      </Row>
      <Row label="하위 이슈">
        <ChildrenRow
          target={target}
          issue={issue}
          candidates={tree.children}
          attaching={tree.attach.isPending}
          onAttach={(number) => tree.attach.mutateAsync(number)}
          onCreated={(key) => void navigate(issueLink(target, key))}
        />
      </Row>
      <Row label="기획">
        <LinkNames
          target={target}
          links={linksOf(links, IssueLinkKind.enum.planning)}
        />
      </Row>
    </>
  );
}

/** E04 속성 탭: 상태(G07) · 담당 · 라벨 · 우선순위 · 연결 문서 · 상위 · 하위 이슈 · 기획 */
export function IssueProperties(props: IssuePropertiesProps) {
  return (
    <div className="flex flex-col px-5 py-3">
      <FieldRows {...props} />
      <RelationRows {...props} />
    </div>
  );
}
