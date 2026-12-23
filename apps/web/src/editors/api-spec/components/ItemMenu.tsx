import { Ellipsis, Trash2 } from 'lucide-react';
import { IconButton, Menu, MenuItem } from '@/ui';

export interface ItemMenuProps {
  name: string;
  onDelete: () => void;
}

/** 고른 항목의 `⋯` 메뉴 */
export function ItemMenu({ name, onDelete }: ItemMenuProps) {
  return (
    <Menu
      label={`${name} 메뉴`}
      trigger={(props) => (
        <IconButton
          size="sm"
          variant="ghost"
          label={`${name} 메뉴`}
          icon={<Ellipsis aria-hidden />}
          {...props}
        />
      )}
    >
      <MenuItem tone="danger" icon={<Trash2 aria-hidden />} onSelect={onDelete}>
        지우기
      </MenuItem>
    </Menu>
  );
}
