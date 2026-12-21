import { MoreHorizontal } from 'lucide-react';
import { IconButton, Menu, MenuItem } from '@/ui';

export const MESSAGE_MENU_LABEL = '댓글 더보기';

export interface MessageMenuProps {
  mine: boolean;
  onCopyLink: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** 댓글 `⋯`(CM-4): 댓글 링크 복사, 내 댓글이면 수정 · 삭제 */
export function MessageMenu({
  mine,
  onCopyLink,
  onEdit,
  onDelete,
}: MessageMenuProps) {
  return (
    <Menu
      label={MESSAGE_MENU_LABEL}
      trigger={(trigger) => (
        <IconButton
          {...trigger}
          variant="ghost"
          size="sm"
          label={MESSAGE_MENU_LABEL}
          icon={<MoreHorizontal />}
        />
      )}
    >
      <MenuItem onSelect={onCopyLink}>댓글 링크 복사</MenuItem>
      {mine && <MenuItem onSelect={onEdit}>수정</MenuItem>}
      {mine && (
        <MenuItem tone="danger" onSelect={onDelete}>
          삭제
        </MenuItem>
      )}
    </Menu>
  );
}
