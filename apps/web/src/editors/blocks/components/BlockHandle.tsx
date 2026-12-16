import { GripVertical, Trash2 } from 'lucide-react';
import type { Command } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { useEffect } from 'react';
import {
  BLOCK_KINDS,
  blockKindOf,
  changeBlockKind,
  deleteBlock,
  selectBlock,
} from '@/editors/blocks/lib/block-kind';
import { blockMenuItems } from '@/editors/blocks/lib/block-menu';
import type { HandleTarget } from '@/editors/blocks/hooks/use-block-handle';
import {
  IconButton,
  Menu,
  MenuItem,
  MenuSeparator,
  type PopoverTriggerProps,
} from '@/ui';
import { HALF } from '@/shared/geometry';

export const HANDLE_LABEL = '블록 손잡이';
export const HANDLE_MENU_LABEL = '블록 편집';
export const DELETE_LABEL = '삭제';

/** IconButton size sm(size-7)의 폭 · 높이 */
const HANDLE_SIZE = 28;

const LABEL_OF: ReadonlyMap<string, string> = new Map(
  blockMenuItems().map((item) => [item.id, item.label]),
);

interface HandleButtonProps {
  triggerProps: PopoverTriggerProps;
  onPress: () => void;
  onOpenChange: (open: boolean) => void;
}

/** ⠿ 손잡이. 누르면 블록을 고르고 메뉴를 연다(popoverTarget) */
function HandleButton({
  triggerProps,
  onPress,
  onOpenChange,
}: HandleButtonProps) {
  const open = triggerProps['aria-expanded'];
  useEffect(() => onOpenChange(open), [open, onOpenChange]);
  return (
    <IconButton
      {...triggerProps}
      label={HANDLE_LABEL}
      icon={<GripVertical />}
      variant="ghost"
      size="sm"
      onClick={onPress}
    />
  );
}

export interface BlockHandleProps {
  view: EditorView | null;
  /** 없으면 손잡이를 그리지 않는다 */
  target: HandleTarget | null;
  onMenuOpenChange: (open: boolean) => void;
}

/**
 * 블록 왼쪽 손잡이와 블록 메뉴(PRD+6): 지금 종류(✓) · 종류 바꾸기 · 삭제.
 * 손잡이는 편집기 다음 Tab 자리라 키보드로 닿고, 메뉴는 방향키 · Enter · Esc로 쓴다
 */
export function BlockHandle({
  view,
  target,
  onMenuOpenChange,
}: BlockHandleProps) {
  if (!view || !target) {
    return null;
  }
  const { pos, node, box, lineHeight } = target;
  const current = blockKindOf(node);
  const run = (command: Command) => {
    command(view.state, view.dispatch);
  };
  const runAndEdit = (command: Command) => {
    run(command);
    view.focus();
  };

  return (
    <div
      className="absolute"
      style={{
        top: box.top + Math.max(lineHeight - HANDLE_SIZE, 0) / HALF,
        left: box.left - HANDLE_SIZE,
      }}
    >
      <Menu
        label={HANDLE_MENU_LABEL}
        trigger={(triggerProps) => (
          <HandleButton
            triggerProps={triggerProps}
            onPress={() => run(selectBlock(pos))}
            onOpenChange={onMenuOpenChange}
          />
        )}
      >
        {current &&
          BLOCK_KINDS.map((kind) => (
            <MenuItem
              key={kind}
              selected={kind === current}
              onSelect={() => runAndEdit(changeBlockKind(pos, kind))}
            >
              {LABEL_OF.get(kind)}
            </MenuItem>
          ))}
        {current && <MenuSeparator />}
        <MenuItem
          tone="danger"
          icon={<Trash2 />}
          onSelect={() => runAndEdit(deleteBlock(pos))}
        >
          {DELETE_LABEL}
        </MenuItem>
      </Menu>
    </div>
  );
}
