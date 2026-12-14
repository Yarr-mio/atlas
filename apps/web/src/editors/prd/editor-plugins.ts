import {
  baseKeymap,
  chainCommands,
  exitCode,
  toggleMark,
} from 'prosemirror-commands';
import { dropCursor } from 'prosemirror-dropcursor';
import { undoInputRule } from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import {
  liftListItem,
  sinkListItem,
  splitListItem,
} from 'prosemirror-schema-list';
import { Plugin } from 'prosemirror-state';
import { goToNextCell, tableEditing } from 'prosemirror-tables';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { RefObject } from 'react';
import { ySyncPlugin } from 'y-prosemirror';
import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';
import { resetBlockAtStart } from '@/editors/prd/block-backspace';
import { markdownShortcuts } from '@/editors/prd/markdown-shortcuts';
import { undoActionOf } from '@/shared/undo';
import { prdMarks, prdNodes } from '@/editors/prd/prd-schema';
import { remoteCursors } from '@/editors/prd/remote-cursors';
import { hintSpots } from '@/editors/prd/section-hint';

/** 열린 `/` 메뉴가 방향키 · Enter · Esc를 먼저 받는다. 처리했으면 true */
export type MenuKeyHandler = (event: KeyboardEvent) => boolean;

export const EMPTY_CLASS = 'prd-empty';
export const PLACEHOLDER_ATTR = 'data-placeholder';

/** 빈 본문 · 빈 소제목 아래 회색 안내 문구(PRD-4 · C21 · hintSpots) */
function placeholder(text: string): Plugin {
  return new Plugin({
    props: {
      decorations(state) {
        const spots = hintSpots(state.doc, text);
        if (spots.length === 0) {
          return null;
        }
        return DecorationSet.create(
          state.doc,
          spots.map((spot) =>
            Decoration.node(spot.from, spot.to, {
              class: EMPTY_CLASS,
              [PLACEHOLDER_ATTR]: spot.text,
            }),
          ),
        );
      },
    },
  });
}

function menuKeys(handlerRef: RefObject<MenuKeyHandler | null>): Plugin {
  return new Plugin({
    props: {
      handleKeyDown: (_view, event) => handlerRef.current?.(event) ?? false,
    },
  });
}

/**
 * ProseMirror는 Mod-Z를 preventDefault해 브라우저 되돌리기를 막는다. 그러면 공통 ⌘Z(useDocUndo)가
 * "이미 처리됨"으로 보고 건너뛰므로, 되돌리기 키는 ProseMirror가 손대지 않고 창으로 올려 보낸다(C-10)
 */
function passUndoKeys(): Plugin {
  return new Plugin({
    props: {
      handleDOMEvents: {
        keydown: (_view, event) => undoActionOf(event) !== null,
      },
    },
  });
}

const PREVIOUS = -1;
const NEXT = 1;

/** ⌘Z는 여기 두지 않는다: 문서 화면의 공통 실행 취소(useDocUndo)가 받는다(C-10) */
function prdKeymap(): Plugin {
  return keymap({
    'Mod-b': toggleMark(prdMarks.strong),
    'Mod-i': toggleMark(prdMarks.em),
    'Mod-Shift-x': toggleMark(prdMarks.strike),
    'Mod-e': toggleMark(prdMarks.code),
    Enter: splitListItem(prdNodes.list_item),
    Tab: chainCommands(sinkListItem(prdNodes.list_item), goToNextCell(NEXT)),
    'Shift-Tab': chainCommands(
      liftListItem(prdNodes.list_item),
      goToNextCell(PREVIOUS),
    ),
    'Shift-Enter': chainCommands(exitCode, (state, dispatch) => {
      dispatch?.(
        state.tr
          .replaceSelectionWith(prdNodes.hard_break.create())
          .scrollIntoView(),
      );
      return true;
    }),
    Backspace: chainCommands(undoInputRule, resetBlockAtStart),
  });
}

export interface SectionPluginsInput {
  body: Y.XmlFragment;
  placeholderText: string;
  menuKeysRef: RefObject<MenuKeyHandler | null>;
  /** 있으면 팀원 커서 · 이름표(C-13)를 그린다 */
  awareness: Awareness | null;
}

/** 절 편집기 하나의 플러그인. Y.XmlFragment가 원본이고 y-prosemirror가 화면과 맞춘다 */
export function sectionPlugins(input: SectionPluginsInput): Plugin[] {
  return [
    ySyncPlugin(input.body) as Plugin,
    passUndoKeys(),
    menuKeys(input.menuKeysRef),
    markdownShortcuts(),
    prdKeymap(),
    keymap(baseKeymap),
    tableEditing(),
    dropCursor(),
    placeholder(input.placeholderText),
    ...(input.awareness ? remoteCursors(input.awareness) : []),
  ];
}
