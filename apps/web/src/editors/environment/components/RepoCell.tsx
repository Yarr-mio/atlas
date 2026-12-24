import { useState } from 'react';
import {
  CELL_BUTTON_CLASS,
  EMPTY_CELL,
} from '@/editors/environment/components/cell-button';
import { CellMessage } from '@/editors/environment/components/TextCell';
import { useEnvironmentContext } from '@/editors/environment/hooks/environment-context';
import { Badge, Menu, MenuItem } from '@/ui';

export interface RepoCellProps {
  label: string;
  value: string | null;
  /** 거부되면 안내 문구를 돌려준다 */
  commit: (alias: string | null) => string | null;
}

const NO_REPO = '레포 없음';

/** 변수를 쓰는 레포(D15 별칭 칩). 프로젝트에서 지운 레포의 별칭도 그대로 보인다 */
export function RepoCell({ label, value, commit }: RepoCellProps) {
  const { repoAliases } = useEnvironmentContext();
  const [error, setError] = useState<string | null>(null);
  const pick = (alias: string | null) => setError(commit(alias));
  return (
    <td>
      <Menu
        label={label}
        trigger={(props) => (
          <button
            type="button"
            aria-label={`${label}: ${value ?? NO_REPO}`}
            className={CELL_BUTTON_CLASS}
            {...props}
          >
            {value === null ? (
              EMPTY_CELL
            ) : (
              <Badge tone="outline">{value}</Badge>
            )}
          </button>
        )}
      >
        {repoAliases.map((alias) => (
          <MenuItem
            key={alias}
            selected={alias === value}
            onSelect={() => pick(alias)}
          >
            {alias}
          </MenuItem>
        ))}
        <MenuItem selected={value === null} onSelect={() => pick(null)}>
          {NO_REPO}
        </MenuItem>
      </Menu>
      {error && <CellMessage refused>{error}</CellMessage>}
    </td>
  );
}
