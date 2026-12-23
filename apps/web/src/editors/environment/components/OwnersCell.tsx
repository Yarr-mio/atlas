import {
  CELL_BUTTON_CLASS,
  EMPTY_CELL,
} from '@/editors/environment/components/cell-button';
import { useEnvironmentContext } from '@/editors/environment/hooks/environment-context';
import { ownerNames } from '@/editors/environment/lib/owner-names';
import { Popover } from '@/ui';
import { Checkbox } from '@/ui/Choice';

export interface OwnersCellProps {
  label: string;
  owners: readonly string[];
  onChange: (userId: string, on: boolean) => void;
}

const NO_OWNER = '없음';

/** 환경 담당(여러 명). 표시용이며 권한이 아니다 */
export function OwnersCell({ label, owners, onChange }: OwnersCellProps) {
  const { members } = useEnvironmentContext();
  const names = ownerNames(owners, members);
  return (
    <td>
      <Popover
        role="dialog"
        label={label}
        trigger={(props) => (
          <button
            type="button"
            aria-label={`${label}: ${names ?? NO_OWNER}`}
            className={CELL_BUTTON_CLASS}
            {...props}
          >
            <span className="truncate">{names ?? EMPTY_CELL}</span>
          </button>
        )}
      >
        {members.map(({ userId, name }) => (
          <Checkbox
            key={userId}
            checked={owners.includes(userId)}
            onChange={(event) => onChange(userId, event.currentTarget.checked)}
          >
            {name}
          </Checkbox>
        ))}
      </Popover>
    </td>
  );
}
