import { CanvasContextMenu } from '@/editors/design-canvas/commands/components/CanvasContextMenu';
import { ShortcutDialog } from '@/editors/design-canvas/commands/components/ShortcutDialog';
import type { DesignCommands } from '@/editors/design-canvas/commands/hooks/use-design-commands';

/** 편집기 위에 뜨는 우클릭 메뉴(CV-20)와 단축키 표(CV-27) */
export function DesignCommandOverlays({
  commands,
  selectedCount,
}: {
  commands: DesignCommands;
  selectedCount: number;
}) {
  const { menu, shortcuts, run } = commands;
  return (
    <>
      {menu.menu && (
        <CanvasContextMenu
          key={`${menu.menu.client.x}:${menu.menu.client.y}`}
          at={menu.menu}
          selectedCount={selectedCount}
          run={run}
          onClose={menu.close}
        />
      )}
      <ShortcutDialog
        open={shortcuts.open}
        onClose={() => shortcuts.setOpen(false)}
      />
    </>
  );
}
