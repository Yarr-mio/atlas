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
import type { Schema } from 'prosemirror-model';
import { Plugin } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { RefObject } from 'react';
import { ySyncPlugin } from 'y-prosemirror';
import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';
import {
  joinAfterWrapper,
  resetBlockAtStart,
} from '@/editors/blocks/lib/block-backspace';
import { commentFocusPlugin } from '@/editors/blocks/lib/comment-focus-plugin';
import type { HintsOf } from '@/editors/blocks/lib/block-hint';
import { blockMarksOf, blockNodesOf } from '@/editors/blocks/lib/block-schema';
import { markdownShortcuts } from '@/editors/blocks/lib/markdown-shortcuts';
import { remoteCursors } from '@/editors/blocks/lib/remote-cursors';
import { undoActionOf } from '@/shared/undo';

/** 열린 `/` 메뉴가 방향키 · Enter · Esc를 먼저 받는다. 처리했으면 true */
export type MenuKeyHandler = (event: KeyboardEvent) => boolean;

export const EMPTY_CLASS = 'block-empty';
export const PLACEHOLDER_ATTR = 'data-placeholder';

/** 빈 문단 회색 안내 문구(PRD-4 · C21). 자리는 문서마다 hintsOf가 정한다 */
function placeholder(hintsOf: HintsOf): Plugin {
  return new Plugin({
    props: {
      decorations(state) {
        const spots = hintsOf(state.doc);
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

/** ⌘Z는 여기 두지 않는다: 문서 화면의 공통 실행 취소(useDocUndo)가 받는다(C-10) */
function blockKeymap(schema: Schema): Plugin {
  const nodes = blockNodesOf(schema);
  const marks = blockMarksOf(schema);
  return keymap({
    'Mod-b': toggleMark(marks.strong),
    'Mod-i': toggleMark(marks.em),
    'Mod-Shift-x': toggleMark(marks.strike),
    'Mod-e': toggleMark(marks.code),
    Enter: splitListItem(nodes.list_item),
    Tab: sinkListItem(nodes.list_item),
    'Shift-Tab': liftListItem(nodes.list_item),
    'Shift-Enter': chainCommands(exitCode, (state, dispatch) => {
      dispatch?.(
        state.tr
          .replaceSelectionWith(nodes.hard_break.create())
          .scrollIntoView(),
      );
      return true;
    }),
    Backspace: chainCommands(
      undoInputRule,
      resetBlockAtStart,
      joinAfterWrapper,
    ),
  });
}

export interface BlockPluginsInput {
  body: Y.XmlFragment;
  schema: Schema;
  hintsOf: HintsOf;
  /** 문서가 더하는 플러그인(PRD 표). 기본 키 처리 뒤에 둔다 */
  extraPlugins: readonly Plugin[];
  menuKeysRef: RefObject<MenuKeyHandler | null>;
  /** 있으면 팀원 커서 · 이름표(C-13)를 그린다 */
  awareness: Awareness | null;
}

/** 블록 편집기 하나의 플러그인. Y.XmlFragment가 원본이고 y-prosemirror가 화면과 맞춘다 */
export function blockPlugins(input: BlockPluginsInput): Plugin[] {
  return [
    ySyncPlugin(input.body) as Plugin,
    passUndoKeys(),
    menuKeys(input.menuKeysRef),
    markdownShortcuts(input.schema),
    blockKeymap(input.schema),
    keymap(baseKeymap),
    ...input.extraPlugins,
    dropCursor(),
    placeholder(input.hintsOf),
    ...(input.awareness ? remoteCursors(input.awareness) : []),
    commentFocusPlugin(),
  ];
}
