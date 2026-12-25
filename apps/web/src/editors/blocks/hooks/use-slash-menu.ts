import type { EditorState } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { type RefObject, useEffect, useLayoutEffect, useState } from 'react';
import {
  applyBlock,
  type BlockMenuItem,
  filterBlocks,
} from '@/editors/blocks/lib/block-menu';
import type { MenuKeyHandler } from '@/editors/blocks/lib/block-plugins';
import {
  mentionQueryOf,
  type SlashQuery,
  slashQueryOf,
} from '@/editors/blocks/lib/slash-query';
import { isMenuNavigationKey, nextMenuIndex } from '@/ui/menu-navigation';

const Key = {
  Enter: 'Enter',
  Escape: 'Escape',
} as const;

export interface SlashMenu {
  slash: SlashQuery;
  items: BlockMenuItem[];
  activeIndex: number;
  choose: (item: BlockMenuItem) => void;
}

interface Cursor {
  query: string;
  index: number;
}

interface MenuKeyActions {
  menu: SlashMenu;
  move: (cursor: Cursor) => void;
  dismiss: () => void;
}

/** 열린 메뉴의 키: 방향키 이동 · Enter 고르기 · Esc 닫기(PRD-6) */
function menuKeyHandler({
  menu,
  move,
  dismiss,
}: MenuKeyActions): MenuKeyHandler {
  return (event) => {
    if (isMenuNavigationKey(event.key)) {
      move({
        query: menu.slash.query,
        index: nextMenuIndex(menu.activeIndex, menu.items.length, event.key),
      });
      return true;
    }
    if (event.key === Key.Escape) {
      dismiss();
      return true;
    }
    const item = menu.items[menu.activeIndex];
    if (event.key === Key.Enter && item) {
      menu.choose(item);
      return true;
    }
    return false;
  };
}

function isDismissed(slash: SlashQuery, dismissed: SlashQuery | null): boolean {
  return dismissed?.from === slash.from && dismissed.query === slash.query;
}

/** 친 글자로 거른 항목과 고른 자리. 검색어가 바뀌면 첫 항목부터 */
function openMenu(
  view: EditorView,
  slash: SlashQuery,
  cursor: Cursor,
  allItems: readonly BlockMenuItem[],
): SlashMenu | null {
  const items = filterBlocks(allItems, slash.query);
  if (slash.inline && items.length === 0) {
    return null;
  }
  const index = cursor.query === slash.query ? cursor.index : 0;
  return {
    slash,
    items,
    activeIndex: Math.min(index, Math.max(items.length - 1, 0)),
    choose: (item) => applyBlock(view, item, slash),
  };
}

export interface SlashMenuSource {
  items: readonly BlockMenuItem[];
  inline?: boolean | undefined;
  /** 있으면 `@`로 여는 팀원 항목 */
  mentions?: readonly BlockMenuItem[] | undefined;
}

function openQueryOf(
  state: EditorState,
  inline: boolean | undefined,
  mentions: boolean,
): SlashQuery | null {
  return (
    slashQueryOf(state, inline) ?? (mentions ? mentionQueryOf(state) : null)
  );
}

/**
 * `/` 블록 메뉴 상태(PRD-6): items 중 친 글자로 거르고, 방향키로 옮기고, Enter로 고르고, Esc로 닫는다.
 * 포커스는 편집기에 남고 키는 menuKeysRef로 먼저 받는다.
 * inline이면 글 중간의 `/`에서도 열고, 편집기를 벗어나면 닫는다
 */
export function useSlashMenu(
  view: EditorView | null,
  state: EditorState | null,
  menuKeysRef: RefObject<MenuKeyHandler | null>,
  { items, inline, mentions }: SlashMenuSource,
): SlashMenu | null {
  const [cursor, setCursor] = useState<Cursor>({ query: '', index: 0 });
  const [dismissed, setDismissed] = useState<SlashQuery | null>(null);
  const hasMentions = mentions !== undefined;
  const slash = state ? openQueryOf(state, inline, hasMentions) : null;
  const menu =
    view && slash && !isDismissed(slash, dismissed)
      ? openMenu(view, slash, cursor, (slash.mention ? mentions : items) ?? [])
      : null;

  const onKey = menu
    ? menuKeyHandler({
        menu,
        move: setCursor,
        dismiss: () => setDismissed(menu.slash),
      })
    : null;

  useLayoutEffect(() => {
    menuKeysRef.current = onKey;
  });

  useEffect(() => {
    if (!view || !inline) {
      return undefined;
    }
    const { dom } = view;
    const onBlur = () =>
      setDismissed(openQueryOf(view.state, inline, hasMentions));
    dom.addEventListener('blur', onBlur);
    return () => dom.removeEventListener('blur', onBlur);
  }, [view, inline, hasMentions]);

  return menu;
}
