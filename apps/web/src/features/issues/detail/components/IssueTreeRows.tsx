import type { IssueDetail, IssueSummary } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { ChevronDown, Plus } from 'lucide-react';
import { useState } from 'react';
import { ISSUE_STATUS_TONE } from '@/features/issues/detail/lib/issue-display';
import { LazyNewIssueDialog as NewIssueDialog } from '@/features/issues/components/LazyIssues';
import { issueLink, type IssueTarget } from '@/features/issues/lib/links';
import { errorMessage } from '@/shared/api-client';
import { Badge, Button, cx, Popover, Select } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const NONE = '';
const NO_PARENT = '없음';
const PARENT_LABEL = '상위 이슈';
const CHILDREN_LABEL = '하위 이슈';
const ATTACH_LABEL = '하위 이슈 연결';
const HAS_CHILDREN = '하위 이슈가 있어 상위를 둘 수 없습니다';
const IS_CHILD = '하위 이슈는 한 단계까지라 하위를 둘 수 없습니다';
const ATTACH_FAILED = '하위 이슈로 잇지 못했습니다.';

function options(issues: readonly IssueSummary[], empty: string) {
  return [
    { value: NONE, label: empty },
    ...issues.map(({ number, key, title }) => ({
      value: String(number),
      label: `${key} ${title}`,
    })),
  ];
}

export interface ParentRowProps {
  issue: IssueDetail;
  candidates: readonly IssueSummary[];
  onChange: (parentNumber: number | null) => void;
}

/** 상위 이슈(하위 이슈는 1단계까지): 하위를 가진 이슈는 상위를 둘 수 없다 */
export function ParentRow({ issue, candidates, onChange }: ParentRowProps) {
  if (issue.children.length > 0) {
    return (
      <span className="text-body-sm text-text-tertiary" title={HAS_CHILDREN}>
        {NO_PARENT}
      </span>
    );
  }
  return (
    <Select
      label={PARENT_LABEL}
      hideLabel
      size="sm"
      value={issue.parent ? String(issue.parent.number) : NONE}
      options={options(candidates, NO_PARENT)}
      onChange={(value) => onChange(value === NONE ? null : Number(value))}
    />
  );
}

export interface ChildrenRowProps {
  target: IssueTarget;
  issue: IssueDetail;
  candidates: readonly IssueSummary[];
  attaching: boolean;
  onAttach: (childNumber: number) => Promise<unknown>;
  onCreated: (issueKey: string) => void;
}

function ChildList({
  target,
  issue,
}: Pick<ChildrenRowProps, 'target' | 'issue'>) {
  return (
    <ul
      aria-label={CHILDREN_LABEL}
      className="flex max-h-48 flex-col overflow-y-auto border-b border-border-subtle pb-1"
    >
      {issue.children.map((child) => (
        <li key={child.number} className="flex h-8 items-center gap-1.5 px-2">
          <Link
            {...issueLink(target, child.key)}
            className="min-w-0 flex-1 truncate text-body-sm text-text-accent hover:underline"
          >
            {child.key} {child.title}
          </Link>
          <Badge tone={ISSUE_STATUS_TONE[child.status]}>{child.status}</Badge>
        </li>
      ))}
    </ul>
  );
}

/** 하위 이슈 연결: 상위 없는 이슈를 고르면 그 이슈의 상위를 이 이슈로 고친다 */
function AttachSelect({
  candidates,
  attaching,
  onAttach,
}: Pick<ChildrenRowProps, 'candidates' | 'attaching' | 'onAttach'>) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <>
      <Select
        label={ATTACH_LABEL}
        hideLabel
        size="sm"
        disabled={attaching}
        value={NONE}
        placeholder={ATTACH_LABEL}
        options={options(candidates, ATTACH_LABEL)}
        onChange={(value) => {
          if (value === NONE) {
            return;
          }
          setMessage(null);
          onAttach(Number(value)).catch((cause: unknown) =>
            setMessage(errorMessage(cause, ATTACH_FAILED)),
          );
        }}
      />
      {message && (
        <p role="alert" className="w-full text-caption text-text-danger">
          {message}
        </p>
      )}
    </>
  );
}

/** 개수 ⌄를 누르면 하위 이슈 목록(상태) · 만들기 · 연결 */
function ChildrenPopover({
  onCreate,
  ...props
}: ChildrenRowProps & { onCreate: () => void }) {
  const { target, issue } = props;
  const count = issue.children.length;
  const summary = count === 0 ? NO_PARENT : `${count}개`;
  return (
    <Popover
      role="dialog"
      label={CHILDREN_LABEL}
      trigger={(trigger) => (
        <button
          type="button"
          aria-label={`${CHILDREN_LABEL}: ${summary}`}
          className={cx(
            FOCUS_RING,
            'inline-flex items-center gap-1 rounded-sm pt-0.5 text-body-sm',
            count === 0 ? 'text-text-tertiary' : 'text-text',
          )}
          {...trigger}
        >
          {summary}
          <ChevronDown aria-hidden className="size-4 text-icon-subtle" />
        </button>
      )}
    >
      {(close) => (
        <div className="flex w-72 flex-col gap-1.5 p-1">
          {count > 0 && <ChildList target={target} issue={issue} />}
          <Button
            variant="ghost"
            size="sm"
            className="self-start"
            leadingIcon={<Plus aria-hidden />}
            onClick={() => {
              close();
              onCreate();
            }}
          >
            하위 이슈 만들기
          </Button>
          <AttachSelect {...props} />
        </div>
      )}
    </Popover>
  );
}

/** 하위 이슈: 만들기는 상위를 이 이슈로 둔 새 이슈 창, 연결은 상위 없는 이슈를 하위로 */
export function ChildrenRow(props: ChildrenRowProps) {
  const { target, issue, onCreated } = props;
  const [creating, setCreating] = useState(false);
  if (issue.parent) {
    return <span className="text-caption text-text-tertiary">{IS_CHILD}</span>;
  }
  return (
    <>
      <ChildrenPopover {...props} onCreate={() => setCreating(true)} />
      <NewIssueDialog
        ws={target.ws}
        projectKey={target.projectKey}
        open={creating}
        parentNumber={issue.number}
        onClose={() => setCreating(false)}
        onCreated={(key) => {
          setCreating(false);
          onCreated(key);
        }}
      />
    </>
  );
}
