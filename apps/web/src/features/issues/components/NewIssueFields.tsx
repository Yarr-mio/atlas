import {
  ISSUE_BODY_MAX,
  ISSUE_PRIORITY_LABEL,
  ISSUE_TITLE_MAX,
  IssuePriority,
  IssueStatus,
  type IssueSummary,
  type Label,
  type Member,
} from '@polaris/schema';
import { NONE, type NewIssueForm } from '@/features/issues/lib/new-issue-form';
import { AssigneeField } from '@/features/qa';
import { Input, Select, type SelectOption, TextArea } from '@/ui';

const STATUS_OPTIONS: SelectOption<IssueStatus>[] = IssueStatus.options.map(
  (status) => ({ value: status, label: status }),
);
const PRIORITY_OPTIONS: SelectOption<IssuePriority>[] =
  IssuePriority.options.map((priority) => ({
    value: priority,
    label: ISSUE_PRIORITY_LABEL[priority],
  }));
const NO_LABEL = '라벨 없음';
const NO_PARENT = '상위 이슈 없음';

export interface NewIssueFieldsProps {
  form: NewIssueForm;
  members: readonly Member[];
  labels: readonly Label[];
  parents: readonly IssueSummary[];
  onChange: (next: NewIssueForm) => void;
}

function labelOptions(labels: readonly Label[]): SelectOption<string>[] {
  return [
    { value: NONE, label: NO_LABEL },
    ...labels.map(({ id, name }) => ({ value: id, label: name })),
  ];
}

function parentOptions(parents: readonly IssueSummary[]) {
  return [
    { value: NONE, label: NO_PARENT },
    ...parents.map(({ number, key, title }) => ({
      value: String(number),
      label: `${key} ${title}`,
    })),
  ] satisfies SelectOption<string>[];
}

/** 상태 · 우선순위 · 라벨 · 상위 이슈 줄(H01) */
function IssueSelects({
  form,
  labels,
  parents,
  onChange,
}: Omit<NewIssueFieldsProps, 'members'>) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Select
        label="상태"
        value={form.status}
        options={STATUS_OPTIONS}
        onChange={(status) => onChange({ ...form, status })}
      />
      <Select
        label="우선순위"
        value={form.priority}
        options={PRIORITY_OPTIONS}
        onChange={(priority) => onChange({ ...form, priority })}
      />
      <Select
        label="라벨"
        value={form.labelId}
        options={labelOptions(labels)}
        onChange={(labelId) => onChange({ ...form, labelId })}
      />
      <Select
        label="상위 이슈"
        value={form.parentNumber}
        options={parentOptions(parents)}
        onChange={(parentNumber) => onChange({ ...form, parentNumber })}
      />
    </div>
  );
}

/** 새 이슈 창 칸: 제목 · 설명(Markdown) · 담당 · 상태 · 우선순위 · 라벨 · 상위 이슈 */
export function NewIssueFields(props: NewIssueFieldsProps) {
  const { form, members, onChange } = props;
  return (
    <div className="flex flex-col gap-3">
      <Input
        label="제목"
        value={form.title}
        maxLength={ISSUE_TITLE_MAX}
        onChange={(event) =>
          onChange({ ...form, title: event.currentTarget.value })
        }
      />
      <TextArea
        label="설명"
        rows={4}
        value={form.bodyMd}
        maxLength={ISSUE_BODY_MAX}
        onChange={(event) =>
          onChange({ ...form, bodyMd: event.currentTarget.value })
        }
      />
      <AssigneeField
        members={members}
        value={form.assigneeIds}
        onChange={(assigneeIds) => onChange({ ...form, assigneeIds })}
      />
      <IssueSelects {...props} />
    </div>
  );
}
