import { useId, useLayoutEffect, useRef } from 'react';
import type { SlashMenu } from '@/editors/blocks/hooks/use-slash-menu';
import { cx } from '@/ui';

export const NO_MATCH_MESSAGE = '일치하는 블록이 없습니다';
const MENU_LABEL = '블록 메뉴';
const ACTIVE_OPTION = '[aria-selected="true"]';

export interface SlashMenuListProps {
  menu: SlashMenu;
  /** 편집기 위 왼쪽 위 기준 위치 */
  top: number;
  left: number;
}

/** `/` 블록 메뉴(PRD-6). 포커스는 편집기에 두고 항목은 마우스 · 방향키로 고른다. 고른 항목은 늘 보이게 스크롤한다 */
export function SlashMenuList({ menu, top, left }: SlashMenuListProps) {
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    listRef.current
      ?.querySelector(ACTIVE_OPTION)
      ?.scrollIntoView({ block: 'nearest' });
  }, [menu.activeIndex]);

  return (
    <div
      ref={listRef}
      role="listbox"
      id={id}
      aria-label={MENU_LABEL}
      style={{ top, left }}
      className="absolute z-10 max-h-72 w-52 overflow-auto rounded-control border border-border bg-surface p-1 shadow-popover"
    >
      {menu.items.length === 0 ? (
        <p className="px-2 py-1.5 text-body-sm text-text-tertiary">
          {NO_MATCH_MESSAGE}
        </p>
      ) : (
        menu.items.map((item, index) => (
          <div
            key={item.id}
            role="option"
            aria-selected={index === menu.activeIndex}
            className={cx(
              'cursor-pointer rounded-sm px-2 py-1.5 text-body-sm text-text',
              index === menu.activeIndex && 'bg-surface-selected',
            )}
            onMouseDown={(event) => {
              event.preventDefault();
              menu.choose(item);
            }}
          >
            {item.label}
          </div>
        ))
      )}
    </div>
  );
}
