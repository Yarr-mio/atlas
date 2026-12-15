import type { ScreenNodeView } from '@polaris/doc-model';
import { type RefObject, useCallback, useMemo, useRef, useState } from 'react';
import type * as Y from 'yjs';
import type { CanvasView } from '@/editors/canvas';
import {
  type CanvasZoom,
  type CommandEnv,
  type CommandInput,
  duplicateMove,
  runCommand,
} from '@/editors/design-canvas/commands/lib/command-handlers';
import type { DesignCommand } from '@/editors/design-canvas/commands/lib/design-commands';
import { useClipAssets } from '@/editors/design-canvas/commands/hooks/use-clip-assets';
import { useCanvasContextMenu } from '@/editors/design-canvas/commands/hooks/use-canvas-context-menu';
import { useCommandKeys } from '@/editors/design-canvas/commands/hooks/use-command-keys';
import type { Preview, Reparent } from '@/editors/design-canvas/selection';
import type { AssetTarget } from '@/shared/asset-upload';
import type { UndoOrigin } from '@/shared/undo';

export interface DesignCommandsInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  nodes: readonly ScreenNodeView[];
  selectedIds: ReadonlySet<string>;
  setSelected: (ids: ReadonlySet<string>) => void;
  /** 편집기 전체(레이어 열 · 캔버스). 키 · 우클릭을 받는 곳 */
  scope: RefObject<Element | null>;
  viewRef: RefObject<CanvasView | null>;
  /** 이 화면 설계의 프로젝트. 다른 프로젝트에서 복사한 이미지를 여기로 복사한다 */
  assets?: AssetTarget | undefined;
}

/**
 * 편집 명령(CV-20~28 · CV+5) 상태: 단축키 · 우클릭 메뉴 · 이름 고치기 · 단축키 표 · 보기 배율 · Option/Alt 복제하며 끌기 ·
 * 다른 프로젝트에서 붙인 이미지 복사.
 * 문서 쓰기는 doc-model 명령으로만, 명령 하나 = ⌘Z 한 번
 */
export function useDesignCommands(input: DesignCommandsInput) {
  const { doc, undoOrigin, nodes, selectedIds, setSelected, scope, assets } =
    input;
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const zoomRef = useRef<CanvasZoom | null>(null);
  const clipAssets = useClipAssets(assets);
  const env = useMemo(
    (): Omit<CommandEnv, 'zoom'> => ({
      doc,
      undoOrigin,
      nodes,
      selectedIds,
      setSelected,
      startRename: setRenamingId,
      openShortcuts: () => setShortcutsOpen(true),
      assets,
      prepareClip: clipAssets.prepare,
    }),
    [
      doc,
      undoOrigin,
      nodes,
      selectedIds,
      setSelected,
      assets,
      clipAssets.prepare,
    ],
  );
  const run = useCallback(
    (command: DesignCommand, extra?: CommandInput) =>
      runCommand(command, { ...env, zoom: zoomRef.current }, extra),
    [env],
  );
  const onDuplicateMove = useCallback(
    (preview: Preview, reparents: readonly Reparent[]) =>
      duplicateMove({ ...env, zoom: zoomRef.current }, preview, reparents),
    [env],
  );
  useCommandKeys(scope, run);
  const menu = useCanvasContextMenu(scope, input);
  return {
    run,
    duplicateMove: onDuplicateMove,
    zoomRef,
    menu,
    rename: { id: renamingId, end: () => setRenamingId(null) },
    shortcuts: { open: shortcutsOpen, setOpen: setShortcutsOpen },
    pasteNotice: {
      message: clipAssets.message,
      dismiss: clipAssets.clearMessage,
    },
  };
}

export type DesignCommands = ReturnType<typeof useDesignCommands>;
