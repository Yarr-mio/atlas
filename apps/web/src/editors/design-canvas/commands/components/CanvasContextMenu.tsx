import {
  type KeyboardEvent,
  type ReactNode,
  type ToggleEvent,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react';
import { clipMemory } from '@/editors/design-canvas/commands/lib/clip-text';
import {
  chordText,
  isMacPlatform,
} from '@/editors/design-canvas/commands/lib/command-keys';
import {
  COMMAND_BY_ID,
  DesignCommand,
} from '@/editors/design-canvas/commands/lib/design-commands';
import {
  MIN_ALIGN,
  MIN_DISTRIBUTE,
} from '@/editors/design-canvas/commands/lib/arrange';
import type { ContextMenuAt } from '@/editors/design-canvas/commands/hooks/use-canvas-context-menu';
import type { RunCommand } from '@/editors/design-canvas/commands/hooks/use-command-keys';
import { useMenuPlace } from '@/editors/design-canvas/commands/hooks/use-menu-place';
import { MenuItem, MenuSeparator } from '@/ui';
import { moveMenuFocus } from '@/ui/menu-navigation';

const CLOSED = 'closed';
const ITEM_SELECTOR = '[role="menuitem"]:not(:disabled)';

/** 노드 위 메뉴: 묶음마다 구분선 */
const NODE_MENU: readonly (readonly DesignCommand[])[] = [
  [
    DesignCommand.Copy,
    DesignCommand.Cut,
    DesignCommand.Paste,
    DesignCommand.Duplicate,
    DesignCommand.Delete,
    DesignCommand.Rename,
  ],
  [
    DesignCommand.Group,
    DesignCommand.Frame,
    DesignCommand.Ungroup,
    DesignCommand.Row,
  ],
  [
    DesignCommand.Forward,
    DesignCommand.Backward,
    DesignCommand.Front,
    DesignCommand.Back,
  ],
  [
    DesignCommand.AlignLeft,
    DesignCommand.AlignCenterX,
    DesignCommand.AlignRight,
    DesignCommand.AlignTop,
    DesignCommand.AlignCenterY,
    DesignCommand.AlignBottom,
    DesignCommand.DistributeX,
    DesignCommand.DistributeY,
  ],
];
/** 빈 곳 메뉴(CV-20, 커서 채팅은 W15) */
const EMPTY_MENU: readonly (readonly DesignCommand[])[] = [
  [DesignCommand.PasteHere, DesignCommand.SelectAll],
];

const NEEDS: Partial<Record<DesignCommand, number>> = {
  [DesignCommand.Row]: MIN_ALIGN,
  [DesignCommand.AlignLeft]: MIN_ALIGN,
  [DesignCommand.AlignCenterX]: MIN_ALIGN,
  [DesignCommand.AlignRight]: MIN_ALIGN,
  [DesignCommand.AlignTop]: MIN_ALIGN,
  [DesignCommand.AlignCenterY]: MIN_ALIGN,
  [DesignCommand.AlignBottom]: MIN_ALIGN,
  [DesignCommand.DistributeX]: MIN_DISTRIBUTE,
  [DesignCommand.DistributeY]: MIN_DISTRIBUTE,
};
/** 고른 수가 모자라면 끈다. 이름 바꾸기는 하나일 때만 */
function isDisabled(command: DesignCommand, selectedCount: number): boolean {
  return command === DesignCommand.Rename
    ? selectedCount !== 1
    : selectedCount < (NEEDS[command] ?? 0);
}

const COPIES: ReadonlySet<DesignCommand> = new Set([
  DesignCommand.Copy,
  DesignCommand.Cut,
]);
const PASTES: ReadonlySet<DesignCommand> = new Set([
  DesignCommand.Paste,
  DesignCommand.PasteHere,
]);

/** 메뉴 붙여넣기 글자: 이 탭에서 복사한 것, 없으면 시스템 클립보드(브라우저가 허락을 물을 수 있다) */
async function menuClipText(): Promise<string | null> {
  return (
    clipMemory.read() ??
    (await navigator.clipboard?.readText().catch(() => null)) ??
    null
  );
}

const moveFocus = (event: KeyboardEvent<HTMLDivElement>) =>
  moveMenuFocus(event, ITEM_SELECTOR);

/** 명령 묶음마다 구분선, 항목마다 운영체제에 맞는 단축키 글자 */
function MenuGroups({
  groups,
  selectedCount,
  onSelect,
}: {
  groups: readonly (readonly DesignCommand[])[];
  selectedCount: number;
  onSelect: (command: DesignCommand) => void;
}) {
  const mac = isMacPlatform();
  return groups.map((group, index) => (
    <div key={group[0]}>
      {index > 0 && <MenuSeparator />}
      {group.map((command) => {
        const spec = COMMAND_BY_ID.get(command);
        const key = spec?.keys[0];
        return (
          <MenuItem
            key={command}
            onSelect={() => onSelect(command)}
            disabled={isDisabled(command, selectedCount)}
            {...(key ? { shortcut: chordText(key, mac) } : {})}
          >
            {spec?.label}
          </MenuItem>
        );
      })}
    </div>
  ));
}

export interface CanvasContextMenuProps {
  at: ContextMenuAt;
  selectedCount: number;
  run: RunCommand;
  onClose: () => void;
  /** 노드 위 메뉴 맨 아래 묶음(편집 명령이 아닌 항목, 예: PNG로 내보내기). close로 메뉴를 닫는다 */
  nodeExtra?: (close: () => void) => ReactNode;
}

/** 우클릭 메뉴(CV-20): 편집 명령과 운영체제에 맞는 단축키 글자. 고를 수 없는 명령은 꺼 둔다 */
export function CanvasContextMenu({
  at,
  selectedCount,
  run,
  onClose,
  nodeExtra,
}: CanvasContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    ref.current?.showPopover();
  }, []);
  const place = useMenuPlace(ref, at.client);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(ITEM_SELECTOR)?.focus();
  }, []);
  const act = async (command: DesignCommand) => {
    onClose();
    if (COPIES.has(command)) {
      run(command);
      await navigator.clipboard
        ?.writeText(clipMemory.read() ?? '')
        .catch(() => undefined);
      return;
    }
    const text = PASTES.has(command) ? await menuClipText() : undefined;
    run(command, {
      ...(text !== undefined ? { text } : {}),
      ...(command === DesignCommand.PasteHere ? { here: at.canvas } : {}),
    });
  };
  return (
    <div
      ref={ref}
      popover="auto"
      role="menu"
      aria-label="편집 메뉴"
      style={place}
      onToggle={(event: ToggleEvent<HTMLDivElement>) => {
        if (event.newState === CLOSED) {
          onClose();
        }
      }}
      onKeyDown={moveFocus}
      className="inset-auto m-0 min-w-56 overflow-y-auto rounded-control border border-border-subtle bg-surface p-1 text-text shadow-popover"
    >
      <MenuGroups
        groups={at.onNode ? NODE_MENU : EMPTY_MENU}
        selectedCount={selectedCount}
        onSelect={(command) => void act(command)}
      />
      {at.onNode && nodeExtra && (
        <>
          <MenuSeparator />
          {nodeExtra(onClose)}
        </>
      )}
    </div>
  );
}
