import { useQuery } from '@tanstack/react-query';
import {
  assigneeOptions,
  type AssigneeOption,
  toggleAssignee,
} from '@/features/issues/filters/lib/assignee-options';
import { useMembers } from '@/features/workspace-settings';
import { meQuery } from '@/shared/query/me-query';

export interface AssigneeFilterValue {
  ws: string;
  value: readonly string[];
  onChange: (next: string[]) => void;
}

/** 담당 고르기의 줄들과 켜고 끄기. 머리 칸 · 필터 팝오버 · 팀 현황이 같이 쓴다 */
export function useAssigneeOptions({
  ws,
  value,
  onChange,
}: AssigneeFilterValue) {
  const members = useMembers(ws).data?.items;
  const meId = useQuery(meQuery).data?.id ?? null;
  return {
    options: assigneeOptions(value, { members, meId }),
    toggle: (option: AssigneeOption) =>
      onChange(toggleAssignee(value, option, meId)),
  };
}
