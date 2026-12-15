import { PRD_IMAGE_NODE } from '@polaris/schema';
import { keymap } from 'prosemirror-keymap';
import type { Plugin } from 'prosemirror-state';
import { goToNextCell, tableEditing } from 'prosemirror-tables';
import type { EditorView } from 'prosemirror-view';
import type { BlockEditorSetup } from '@/editors/blocks';
import { ImageView, type ImageUrlResolver } from '@/editors/prd/lib/image-view';
import { prdSchema } from '@/editors/prd/lib/prd-schema';
import { hintSpots } from '@/editors/prd/lib/section-hint';

/** 붙여넣기 · 끌어 놓기로 받은 파일을 pos에 넣는다. 받았으면 true */
export type FilesHandler = (
  view: EditorView,
  pos: number,
  files: File[],
) => boolean;

export interface PrdBodyHandlers {
  resolveUrl: ImageUrlResolver;
  onFiles: FilesHandler;
}

const PREVIOUS = -1;
const NEXT = 1;

function filesOf(data: DataTransfer | null): File[] {
  return Array.from(data?.files ?? []);
}

/** 표(PRD+3): Tab · Shift+Tab으로 칸 사이를 옮긴다. 목록 들여쓰기가 먼저다 */
function tablePlugins(): Plugin[] {
  return [
    keymap({ Tab: goToNextCell(NEXT), 'Shift-Tab': goToNextCell(PREVIOUS) }),
    tableEditing(),
  ];
}

/**
 * 절 본문 블록 편집기 설정: PRD 스키마 · 절 안내(PRD-4) · 표(PRD+3) · 이미지(PRD-12).
 * 처리기는 화면을 만든 뒤 바뀔 수 있어 handlers()로 늘 최신 것을 부른다
 */
export function prdBodySetup(
  placeholderText: string,
  handlers: () => PrdBodyHandlers,
): BlockEditorSetup {
  return {
    schema: prdSchema,
    hintsOf: (doc) => hintSpots(doc, placeholderText),
    plugins: tablePlugins(),
    viewProps: {
      nodeViews: {
        [PRD_IMAGE_NODE]: (node, view, getPos) =>
          new ImageView(node, view, getPos, (assetId) =>
            handlers().resolveUrl(assetId),
          ),
      },
      handlePaste: (view, event) =>
        handlers().onFiles(
          view,
          view.state.selection.from,
          filesOf(event.clipboardData),
        ),
      handleDrop: (view, event, _slice, moved) => {
        if (moved) {
          return false;
        }
        const at = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        return handlers().onFiles(
          view,
          at?.pos ?? view.state.selection.from,
          filesOf(event.dataTransfer),
        );
      },
    },
  };
}
