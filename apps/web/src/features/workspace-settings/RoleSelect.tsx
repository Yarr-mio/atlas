import { InviteRole } from '@polaris/schema';
import { Select } from '@/ui';

export interface RoleSelectProps {
  value: InviteRole;
  onChange: (role: InviteRole) => void;
  label?: string;
}

const ROLE_OPTIONS = InviteRole.options.map((role) => ({
  value: role,
  label: role,
}));

/** 초대로 줄 수 있는 역할 선택 (H04 · K04) */
export function RoleSelect({
  value,
  onChange,
  label = '팀 역할',
}: RoleSelectProps) {
  return (
    <Select
      label={label}
      value={value}
      options={ROLE_OPTIONS}
      onChange={onChange}
    />
  );
}
