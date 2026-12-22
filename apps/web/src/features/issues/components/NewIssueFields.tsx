import {
  ISSUE_BODY_MAX,
  ISSUE_PRIORITY_LABEL,
  ISSUE_TITLE_MAX,
  IssuePriority,
  IssueStatus,
} from '@polaris/schema';
import {
  NewIssueAssignees,
  NewIssueLabels,
} from '@/features/issues/components/NewIssuePickers';
import {
  NewIssueLinkButtons,
  NewIssuePicked,
} from '@/features/issues/components/NewIssueLinks';
import type { Dispatch, SetStateAction } from 'react';
import type { IssuesParams } from '@/features/issues/lib/links';
import type { NewIssueForm } from '@/features/issues/lib/new-issue-form';
import { Checkbox } from '@/ui/Choice';
import { Input, Select, type SelectOption, TextArea } from '@/ui';

const STATUS_OPTIONS: SelectOption<IssueStatus>[] = IssueStatus.options.map(
  (status) => ({ value: status, label: status }),
);
const PRIORITY_OPTIONS: SelectOption<IssuePriority>[] =
  IssuePriority.options.map((priority) => ({
    value: priority,
    label: ISSUE_PRIORITY_LABEL[priority],
  }));

/** 새 이슈 창의 칸 하나가 받는 것 */
export interface NewIssueFieldProps {
  target: IssuesParams;
  form: NewIssueForm;
  onChange: Dispatch<SetStateAction<NewIssueForm>>;
}

export interface NewIssueFieldsProps extends NewIssueFieldProps {
  /** 계속 만들기: 만든 뒤 창을 비우고 그대로 둔다 */
  keepOpen: boolean;
  onKeepOpenChange: (keepOpen: boolean) => void;
}

/** 상태 · 담당 · 라벨 · 우선순위 한 줄(H01) */
function PropertyRow(props: NewIssueFieldProps) {
  const { form, onChange } = props;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Select
        label="상태"
        value={form.status}
        options={STATUS_OPTIONS}
        onChange={(status) => onChange({ ...form, status })}
      />
      <NewIssueAssignees {...props} />
      <NewIssueLabels {...props} />
      <Select
        label="우선순위"
        value={form.priority}
        options={PRIORITY_OPTIONS}
        onChange={(priority) => onChange({ ...form, priority })}
      />
    </div>
  );
}

/** 새 이슈 창 칸(H01): 제목 · 설명(Markdown) · 속성 한 줄 · 계속 만들기와 연결 버튼 */
export function NewIssueFields({
  keepOpen,
  onKeepOpenChange,
  ...field
}: NewIssueFieldsProps) {
  const { form, onChange } = field;
  return (
    <div className="flex flex-col gap-4">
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
      <PropertyRow {...field} />
      <div className="flex flex-wrap items-center gap-2">
        <Checkbox
          className="-ml-2"
          checked={keepOpen}
          onChange={(event) => onKeepOpenChange(event.currentTarget.checked)}
        >
          계속 만들기
        </Checkbox>
        <NewIssueLinkButtons {...field} />
      </div>
      <NewIssuePicked {...field} />
    </div>
  );
}
