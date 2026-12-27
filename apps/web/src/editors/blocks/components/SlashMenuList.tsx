import { useId, useLayoutEffect, useRef } from 'react';
import type { SlashMenu } from '@/editors/blocks/hooks/use-slash-menu';
import type { BlockMenuItem } from '@/editors/blocks/lib/block-menu';
import { Avatar, cx } from '@/ui';

export const NO_MATCH_MESSAGE = '일치하는 블록이 없습니다';
const MENU_LABEL = '블록 메뉴';
export const MENTION_MENU_LABEL = '멘션할 팀원';
const ACTIVE_OPTION = '[aria-selected="true"]';

export interface SlashMenuListProps {
  menu: SlashMenu;
  /** 편집기 위 왼쪽 위 기준 위치 */
  top: number;
  left: number;
}

/** 묶음의 첫 항목 위에 그리는 이름, 둘째 묶음부터 구분선 */
function GroupHead({ name, divide }: { name: string; divide: boolean }) {
  return (
    <>
      {divide && (
        <div role="separator" className="mx-1 my-1 h-px bg-border-subtle" />
      )}
      <p className="px-2 pt-1.5 pb-1 text-caption font-medium text-text-tertiary">
        {name}
      </p>
    </>
  );
}

function MenuOption({
  item,
  active,
  onChoose,
}: {
  item: BlockMenuItem;
  active: boolean;
  onChoose: (item: BlockMenuItem) => void;
}) {
  return (
    <div
      role="option"
      aria-selected={active}
      className={cx(
        'cursor-pointer rounded-sm px-2 py-1.5 text-body-sm text-text',
        active && 'bg-surface-selected',
        item.person && 'flex items-center gap-2',
      )}
      onMouseDown={(event) => {
        event.preventDefault();
        onChoose(item);
      }}
    >
      {item.person && <Avatar aria-hidden name={item.label} size={20} />}
      {item.label}
    </div>
  );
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
      aria-label={menu.slash.mention ? MENTION_MENU_LABEL : MENU_LABEL}
      style={{ top, left }}
      className="absolute z-10 max-h-72 w-52 overflow-auto rounded-control border border-border bg-surface p-1 shadow-popover"
    >
      {menu.items.length === 0 ? (
        <p className="px-2 py-1.5 text-body-sm text-text-tertiary">
          {NO_MATCH_MESSAGE}
        </p>
      ) : (
        menu.items.map((item, index) => (
          <div key={item.id} role="presentation">
            {item.group && item.group !== menu.items[index - 1]?.group && (
              <GroupHead name={item.group} divide={index > 0} />
            )}
            <MenuOption
              item={item}
              active={index === menu.activeIndex}
              onChoose={menu.choose}
            />
          </div>
        ))
      )}
    </div>
  );
}
