import { AssigneeChoices } from '@/features/issues/filters/components/AssigneeChoices';
import {
  type AssigneeFilterValue,
  useAssigneeOptions,
} from '@/features/issues/filters/hooks/use-assignee-options';
import { assigneeSummary } from '@/features/issues/filters/lib/assignee-options';
import { Popover } from '@/ui';
import { PickerTrigger } from '@/ui/PickerTrigger';

/** 머리의 `담당: 전체 ⌄`(E01 · E02 · E03): 누르면 사람별 체크 */
export function AssigneeFilter(props: AssigneeFilterValue) {
  const { options } = useAssigneeOptions(props);
  return (
    <Popover
      role="dialog"
      label="담당"
      trigger={(trigger) => (
        <PickerTrigger size="sm" className="max-w-56" {...trigger}>
          {assigneeSummary(options)}
        </PickerTrigger>
      )}
    >
      <div className="w-48">
        <AssigneeChoices {...props} />
      </div>
    </Popover>
  );
}
