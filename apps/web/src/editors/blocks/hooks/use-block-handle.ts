import type { Node } from 'prosemirror-model';
import type { EditorState } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { type FocusEvent, type MouseEvent, useState } from 'react';
import { blockPosAt } from '@/editors/blocks/lib/block-kind';
import {
  boxWithinEditor,
  type OverlayBox,
} from '@/editors/blocks/lib/overlay-position';

/** 손잡이를 붙일 맨 위 블록 */
export interface HandleTarget {
  pos: number;
  node: Node;
  box: OverlayBox;
  /** 첫 줄 높이. 손잡이를 첫 줄 가운데에 둔다 */
  lineHeight: number;
}

export interface BlockHandleEvents {
  onMouseMove: (event: MouseEvent<HTMLElement>) => void;
  onMouseLeave: () => void;
  onFocus: () => void;
  onBlur: (event: FocusEvent<HTMLElement>) => void;
}

export interface BlockHandle {
  target: HandleTarget | null;
  /** 편집기를 감싼 요소에 단다: 마우스가 오른 블록 · 포커스를 따라간다 */
  events: BlockHandleEvents;
  onMenuOpenChange: (open: boolean) => void;
}

function hoveredIndex(
  view: EditorView,
  event: MouseEvent<HTMLElement>,
): number | null {
  if (!(event.target instanceof Element) || !view.dom.contains(event.target)) {
    return null;
  }
  const hit = view.posAtCoords({ left: event.clientX, top: event.clientY });
  if (!hit) {
    return null;
  }
  const { doc } = view.state;
  const index = doc.resolve(hit.inside >= 0 ? hit.inside : hit.pos).index(0);
  return Math.min(index, doc.childCount - 1);
}

function targetAt(
  view: EditorView,
  state: EditorState,
  index: number,
): HandleTarget | null {
  const pos = blockPosAt(state.doc, index);
  const node = pos === null ? null : state.doc.nodeAt(pos);
  const dom = pos === null ? null : view.nodeDOM(pos);
  if (pos === null || !node || !(dom instanceof HTMLElement)) {
    return null;
  }
  return {
    pos,
    node,
    box: boxWithinEditor(view, dom.getBoundingClientRect()),
    lineHeight: Number.parseFloat(getComputedStyle(dom).lineHeight) || 0,
  };
}

/**
 * 블록 손잡이 자리(PRD+6): 마우스가 오른 블록, 없으면 편집기 · 손잡이에 포커스가 있을 때 커서가 든 블록.
 * 메뉴가 열려 있으면 고른 블록에 머문다
 */
export function useBlockHandle(
  view: EditorView | null,
  state: EditorState | null,
): BlockHandle {
  const [hovered, setHovered] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const events: BlockHandleEvents = {
    onMouseMove: (event) => {
      const index = view ? hoveredIndex(view, event) : null;
      if (index !== null) {
        setHovered(index);
      }
    },
    onMouseLeave: () => setHovered(null),
    onFocus: () => setFocused(true),
    onBlur: (event) => {
      if (
        !(event.relatedTarget instanceof globalThis.Node) ||
        !event.currentTarget.contains(event.relatedTarget)
      ) {
        setFocused(false);
      }
    },
  };

  const selected = state?.selection.$from.index(0) ?? null;
  const index = menuOpen ? selected : (hovered ?? (focused ? selected : null));
  const target =
    view && state && index !== null ? targetAt(view, state, index) : null;

  return { target, events, onMenuOpenChange: setMenuOpen };
}
