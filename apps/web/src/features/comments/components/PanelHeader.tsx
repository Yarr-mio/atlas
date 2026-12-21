import { ChevronDown, CircleCheck, MoreHorizontal, X } from 'lucide-react';
import { IconButton, Menu, MenuItem } from '@/ui';

const PANEL_MENU_LABEL = '댓글 창 더보기';

export interface PanelHeaderProps {
  /** 대상 이름(굵게, 제목 앞). 없으면 null */
  target: string | null;
  title: string;
  canResolve: boolean;
  onResolve: () => void;
  hasNext: boolean;
  onNext: () => void;
  /** 링크를 복사할 대화가 없으면 null */
  onCopyLink: (() => void) | null;
  onClose: () => void;
}

/** 댓글 창 머리(C16): 대상 이름 · 제목 · 해결(✓) · 다음 · 더보기(댓글 링크 복사) · 닫기 */
export function PanelHeader({
  target,
  title,
  canResolve,
  onResolve,
  hasNext,
  onNext,
  onCopyLink,
  onClose,
}: PanelHeaderProps) {
  return (
    <header className="flex items-center gap-1 border-b border-border-subtle py-2 pr-2 pl-4">
      <h2 className="min-w-0 flex-1 truncate text-body-sm font-medium text-text">
        {target && <strong className="font-semibold">{target} </strong>}
        {title}
      </h2>
      <IconButton
        variant="ghost"
        size="sm"
        label="해결"
        icon={<CircleCheck />}
        disabled={!canResolve}
        onClick={onResolve}
      />
      <IconButton
        variant="ghost"
        size="sm"
        label="다음 댓글"
        icon={<ChevronDown />}
        disabled={!hasNext}
        onClick={onNext}
      />
      <Menu
        label={PANEL_MENU_LABEL}
        trigger={(trigger) => (
          <IconButton
            {...trigger}
            variant="ghost"
            size="sm"
            label={PANEL_MENU_LABEL}
            icon={<MoreHorizontal />}
          />
        )}
      >
        <MenuItem disabled={!onCopyLink} onSelect={() => onCopyLink?.()}>
          댓글 링크 복사
        </MenuItem>
      </Menu>
      <IconButton
        variant="ghost"
        size="sm"
        label="닫기"
        icon={<X />}
        onClick={onClose}
      />
    </header>
  );
}
