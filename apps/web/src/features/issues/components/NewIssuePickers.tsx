import type { ReactNode } from 'react';
import type { NewIssueFieldProps } from '@/features/issues/components/NewIssueFields';
import { LabelOptions } from '@/features/issues/detail/components/LabelPicker';
import { useNewLabel } from '@/features/issues/detail/hooks/use-new-label';
import { useLabels } from '@/features/issues/hooks/use-issues';
import { keepForm } from '@/features/issues/lib/keep-form';
import { pickedSummary } from '@/features/issues/lib/new-issue-form';
import { AssigneePopover } from '@/features/qa';
import { useMembers } from '@/features/workspace-settings';
import { errorMessage } from '@/shared/api-client';
import { Popover, type PopoverTriggerProps } from '@/ui';
import { PickerTrigger } from '@/ui/PickerTrigger';

const ASSIGNEES = '담당';
const LABELS = '라벨';
const NONE = '없음';
const LABEL_FAILED = '라벨을 만들지 못했습니다.';

/** 칸 이름 + 여러 개 고르는 칸 */
function PickerField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span aria-hidden className="text-body-sm font-medium text-text">
        {label}
      </span>
      {children}
    </div>
  );
}

/** 고른 이름을 보이는 Select 모양 버튼 */
function pickerTrigger(label: string, names: readonly string[]) {
  const picked = pickedSummary(names);
  return function Trigger(props: PopoverTriggerProps) {
    return (
      <PickerTrigger
        className="w-full"
        empty={picked === null}
        aria-label={`${label}: ${picked ?? NONE}`}
        {...props}
      >
        {picked ?? NONE}
      </PickerTrigger>
    );
  };
}

/** 담당(여러 명): 팀원을 찾아 고른다 */
export function NewIssueAssignees({
  target,
  form,
  onChange,
}: NewIssueFieldProps) {
  const members = useMembers(target.ws).data?.items ?? [];
  const names = members
    .filter(({ userId }) => form.assigneeIds.includes(userId))
    .map(({ name }) => name);
  return (
    <PickerField label={ASSIGNEES}>
      <AssigneePopover
        members={members}
        value={form.assigneeIds}
        onChange={(assigneeIds) => onChange({ ...form, assigneeIds })}
        trigger={pickerTrigger(ASSIGNEES, names)}
      />
    </PickerField>
  );
}

/** 라벨(여러 개): 고르거나 창 안에서 새로 만든다. 만든 라벨은 바로 골라진다 */
export function NewIssueLabels({ target, form, onChange }: NewIssueFieldProps) {
  const labels = useLabels(target.ws, target.projectKey).data?.items ?? [];
  const newLabel = useNewLabel(target);
  const selected = labels.filter(({ id }) => form.labelIds.includes(id));
  const toggle = (labelId: string, add: boolean) =>
    onChange({
      ...form,
      labelIds: add
        ? [...form.labelIds, labelId]
        : form.labelIds.filter((id) => id !== labelId),
    });
  return (
    <PickerField label={LABELS}>
      <Popover
        role="dialog"
        label={LABELS}
        onKeyDown={keepForm}
        trigger={pickerTrigger(
          LABELS,
          selected.map(({ name }) => name),
        )}
      >
        <LabelOptions
          labels={labels}
          selected={selected}
          busy={newLabel.isPending}
          createError={
            newLabel.isError
              ? errorMessage(newLabel.error, LABEL_FAILED)
              : undefined
          }
          onToggle={toggle}
          onCreate={async (name, color) => {
            const label = await newLabel.mutateAsync({ name, color });
            onChange((now) => ({
              ...now,
              labelIds: [...now.labelIds, label.id],
            }));
          }}
        />
      </Popover>
    </PickerField>
  );
}
