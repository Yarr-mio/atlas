import { PRD_IMAGE_NODE, PrdNodeType } from '@polaris/schema';
import type { Node } from 'prosemirror-model';
import { type EditorState, NodeSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { boxWithinEditor, type OverlayBox } from '@/editors/blocks';
import { ImageToolbar } from '@/editors/prd/components/ImageToolbar';
import { TableToolbar } from '@/editors/prd/components/TableToolbar';

interface SelectedImage {
  pos: number;
  node: Node;
  box: OverlayBox;
  renderedWidth: number;
  maxWidth: number;
}

function selectedImage(
  view: EditorView,
  state: EditorState,
): SelectedImage | null {
  const { selection } = state;
  if (
    !(selection instanceof NodeSelection) ||
    selection.node.type.name !== PRD_IMAGE_NODE
  ) {
    return null;
  }
  const dom = view.nodeDOM(selection.from);
  const img = dom instanceof HTMLElement ? dom.querySelector('img') : null;
  if (!(dom instanceof HTMLElement) || !img) {
    return null;
  }
  const rect = img.getBoundingClientRect();
  return {
    pos: selection.from,
    node: selection.node,
    box: boxWithinEditor(view, rect),
    renderedWidth: rect.width,
    maxWidth: dom.clientWidth,
  };
}

/** 커서가 든 표의 상자. 표 밖이면 null */
function currentTableBox(
  view: EditorView,
  state: EditorState,
): OverlayBox | null {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if ($from.node(depth).type.name === PrdNodeType.enum.table) {
      const dom = view.nodeDOM($from.before(depth));
      return dom instanceof HTMLElement
        ? boxWithinEditor(view, dom.getBoundingClientRect())
        : null;
    }
  }
  return null;
}

/** 편집기 위에 띄울 PRD 도구: 고른 이미지의 배치 도구 · 커서가 든 표의 행 · 열 추가. 장애 리포트 본문도 쓴다 */
export function PrdBodyOverlay({
  view,
  state,
}: {
  view: EditorView;
  state: EditorState;
}) {
  const image = selectedImage(view, state);
  const tableBox = image ? null : currentTableBox(view, state);
  return (
    <>
      {image && (
        <ImageToolbar
          key={image.pos}
          view={view}
          pos={image.pos}
          node={image.node}
          box={image.box}
          renderedWidth={image.renderedWidth}
          maxWidth={image.maxWidth}
        />
      )}
      {tableBox && <TableToolbar view={view} box={tableBox} />}
    </>
  );
}
