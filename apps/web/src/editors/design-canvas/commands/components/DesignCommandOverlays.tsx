import { CanvasContextMenu } from '@/editors/design-canvas/commands/components/CanvasContextMenu';
import { ShortcutDialog } from '@/editors/design-canvas/commands/components/ShortcutDialog';
import type { DesignCommands } from '@/editors/design-canvas/commands/hooks/use-design-commands';
import type { ReactNode } from 'react';
import { Toast } from '@/ui';

/** 편집기 위에 뜨는 우클릭 메뉴(CV-20) · 단축키 표(CV-27) · 붙여 넣지 못한 이미지 안내 */
export function DesignCommandOverlays({
  commands,
  selectedCount,
  menuNodeExtra,
  notice,
}: {
  commands: DesignCommands;
  selectedCount: number;
  /** 노드 위 우클릭 메뉴 맨 아래 묶음 */
  menuNodeExtra?: (close: () => void) => ReactNode;
  /** 메뉴 항목이 띄우는 안내(예: PNG 내보내기 실패) */
  notice?: ReactNode;
}) {
  const { menu, shortcuts, run, pasteNotice } = commands;
  return (
    <>
      {menu.menu && (
        <CanvasContextMenu
          key={`${menu.menu.client.x}:${menu.menu.client.y}`}
          at={menu.menu}
          selectedCount={selectedCount}
          run={run}
          onClose={menu.close}
          {...(menuNodeExtra ? { nodeExtra: menuNodeExtra } : {})}
        />
      )}
      <ShortcutDialog
        open={shortcuts.open}
        onClose={() => shortcuts.setOpen(false)}
      />
      {pasteNotice.message && (
        <div className="fixed bottom-6 left-1/2 z-20 -translate-x-1/2">
          <Toast tone="danger" onDismiss={pasteNotice.dismiss}>
            {pasteNotice.message}
          </Toast>
        </div>
      )}
      {notice}
    </>
  );
}
