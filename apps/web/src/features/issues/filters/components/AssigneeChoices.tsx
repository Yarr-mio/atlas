import {
  type AssigneeFilterValue,
  useAssigneeOptions,
} from '@/features/issues/filters/hooks/use-assignee-options';
import { Checkbox } from '@/ui/Choice';

/** G06 담당: 사람별 체크(여러 명) · 담당 없음 */
export function AssigneeChoices(props: AssigneeFilterValue) {
  const { options, toggle } = useAssigneeOptions(props);
  return (
    <div className="flex max-h-60 flex-col overflow-y-auto">
      {options.map((option) => (
        <Checkbox
          key={option.value}
          checked={option.checked}
          onChange={() => toggle(option)}
        >
          {option.label}
        </Checkbox>
      ))}
    </div>
  );
}
