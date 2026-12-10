import { InviteRole } from '@polaris/schema';
import { useId } from 'react';

export interface RoleSelectProps {
  value: InviteRole;
  onChange: (role: InviteRole) => void;
  label?: string;
}

/** 초대로 줄 수 있는 역할 선택 (H04 · K04) */
export function RoleSelect({
  value,
  onChange,
  label = '팀 역할',
}: RoleSelectProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-body-sm font-medium text-text">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(InviteRole.parse(event.target.value))}
        className="h-9 rounded-control border border-border bg-surface px-3 text-body text-text"
      >
        {InviteRole.options.map((role) => (
          <option key={role} value={role}>
            {role}
          </option>
        ))}
      </select>
    </div>
  );
}
