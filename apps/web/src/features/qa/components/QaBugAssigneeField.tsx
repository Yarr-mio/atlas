import { useQaBugAssignees } from '@/features/qa/hooks/use-qa-bug-detail';
import { Select } from '@/ui';

const NONE = '';
const NONE_LABEL = '지정 안 함';
const LEFT_LABEL = '팀에 없는 팀원';

/** 올리면서 지정할 담당 개발자 선택 칸 */
export function QaBugAssigneeField({
  ws,
  projectKey,
  projectId,
  value,
  onChange,
}: {
  ws: string;
  projectKey: string;
  projectId: string | undefined;
  value: string;
  onChange: (assigneeId: string) => void;
}) {
  const people = useQaBugAssignees(ws, projectKey, projectId, true).data?.items;
  const left =
    people !== undefined &&
    value !== NONE &&
    !people.some(({ userId }) => userId === value);
  return (
    <Select
      label="담당 개발자"
      className="w-fit"
      value={value}
      placeholder="선택"
      options={[
        { value: NONE, label: NONE_LABEL },
        ...(left ? [{ value, label: LEFT_LABEL }] : []),
        ...(people ?? []).map(({ userId, name }) => ({
          value: userId,
          label: name,
        })),
      ]}
      onChange={onChange}
    />
  );
}
