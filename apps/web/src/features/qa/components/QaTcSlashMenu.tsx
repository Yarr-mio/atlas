import { useId, useLayoutEffect, useRef } from 'react';
import {
  QA_TC_TYPE_GROUP,
  type QaTcSlashItem,
} from '@/features/qa/lib/qa-tc-slash';
import { cx } from '@/ui';

const MENU_LABEL = '칸 메뉴';
const NO_MATCH = '일치하는 항목이 없습니다';
const NO_GROUP = '';
const ACTIVE_OPTION = '[aria-selected="true"]';

function grouped(items: readonly QaTcSlashItem[]): [string, QaTcSlashItem[]][] {
  const groups: [string, QaTcSlashItem[]][] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last[0] === item.group) {
      last[1].push(item);
    } else {
      groups.push([item.group, [item]]);
    }
  }
  return groups;
}

function useSlashPopover(panel: { current: HTMLDivElement | null }) {
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) {
      return;
    }
    if (!element.matches(':popover-open')) {
      element.showPopover();
    }
    return () => {
      if (element.matches(':popover-open')) {
        element.hidePopover();
      }
    };
  }, [panel]);
}

export function QaTcSlashMenu({
  items,
  active,
  anchor,
  onActive,
  onPick,
}: {
  items: readonly QaTcSlashItem[];
  active: number;
  anchor: string;
  onActive: (index: number) => void;
  onPick: (item: QaTcSlashItem) => void;
}) {
  const activeItem = items[active];
  const panel = useRef<HTMLDivElement>(null);
  const listId = useId();
  useSlashPopover(panel);
  useLayoutEffect(() => {
    panel.current
      ?.querySelector(ACTIVE_OPTION)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeItem?.id]);
  return (
    <div
      ref={panel}
      popover="manual"
      onMouseDown={(event) => event.preventDefault()}
      style={{ positionAnchor: anchor }}
      className="inset-auto m-0 mt-1 max-h-96 w-52 overflow-auto rounded-control border border-border bg-surface p-1 text-left shadow-popover [position-area:block-end_span-inline-end] [position-try-fallbacks:flip-block,flip-inline]"
    >
      <div role="listbox" id={listId} aria-label={MENU_LABEL}>
        {items.length === 0 ? (
          <p className="px-2 py-1.5 text-body-sm text-text-tertiary">
            {NO_MATCH}
          </p>
        ) : (
          grouped(items).map(([group, groupItems]) => (
            <SlashGroup
              key={group}
              group={group}
              items={groupItems}
              activeId={activeItem?.id}
              divide={group === QA_TC_TYPE_GROUP}
              onActive={(item) => onActive(items.indexOf(item))}
              onPick={onPick}
            />
          ))
        )}
      </div>
    </div>
  );
}

function SlashGroup({
  group,
  items,
  activeId,
  divide,
  onActive,
  onPick,
}: {
  group: string;
  items: readonly QaTcSlashItem[];
  activeId: string | undefined;
  divide: boolean;
  onActive: (item: QaTcSlashItem) => void;
  onPick: (item: QaTcSlashItem) => void;
}) {
  return (
    <div>
      {divide && <div className="mx-1 my-1 border-t border-border-subtle" />}
      {group !== NO_GROUP && (
        <p className="px-2 pt-1.5 pb-1 text-caption font-medium text-text-tertiary">
          {group}
        </p>
      )}
      {items.map((item) => (
        <div
          key={item.id}
          role="option"
          aria-selected={item.id === activeId}
          className={cx(
            'cursor-pointer rounded-sm px-2 py-1.5 text-left text-body-sm text-text',
            item.id === activeId && 'bg-surface-selected',
          )}
          onMouseMove={() => item.id !== activeId && onActive(item)}
          onMouseDown={(event) => {
            event.preventDefault();
            onPick(item);
          }}
        >
          {item.label}
        </div>
      ))}
    </div>
  );
}
