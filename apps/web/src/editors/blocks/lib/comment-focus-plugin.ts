import { Plugin, PluginKey } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { Decoration, DecorationSet } from 'prosemirror-view';

/** 집중 모드(CM-4a)에서 가림막 위로 띄우는 블록 class(block-editor.css) */
export const COMMENT_FOCUS_CLASS = 'block-comment-focus';

const commentFocusKey = new PluginKey<number | null>('comment-focus');

/** 댓글 창이 열린 블록 하나에 class를 단다. 위치는 편집이 일어나도 따라간다 */
export function commentFocusPlugin(): Plugin<number | null> {
  return new Plugin<number | null>({
    key: commentFocusKey,
    state: {
      init: () => null,
      apply(tr, value) {
        const next: unknown = tr.getMeta(commentFocusKey);
        if (next !== undefined) {
          return typeof next === 'number' ? next : null;
        }
        return value === null ? null : tr.mapping.map(value);
      },
    },
    props: {
      decorations(state) {
        const pos = commentFocusKey.getState(state) ?? null;
        const node = pos === null ? null : state.doc.nodeAt(pos);
        if (pos === null || !node) {
          return null;
        }
        return DecorationSet.create(state.doc, [
          Decoration.node(pos, pos + node.nodeSize, {
            class: COMMENT_FOCUS_CLASS,
          }),
        ]);
      },
    },
  });
}

/** 띄울 블록을 바꾼다. 같으면 아무것도 하지 않는다 */
export function setCommentFocus(view: EditorView, pos: number | null): void {
  if ((commentFocusKey.getState(view.state) ?? null) !== pos) {
    view.dispatch(view.state.tr.setMeta(commentFocusKey, pos));
  }
}
