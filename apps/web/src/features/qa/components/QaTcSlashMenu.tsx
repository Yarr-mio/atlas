import { useId, useLayoutEffect, useRef } from 'react';
import {
  QA_TC_TYPE_GROUP,
  qaTcSlashItems,
  type QaTcSlashItem,
  type QaTcSlashPick,
} from '@/features/qa/lib/qa-tc-slash';
import { cx } from '@/ui';

export { slashQuery } from '@/features/qa/lib/qa-tc-slash';

const MENU_LABEL = '칸 메뉴';
const NO_MATCH = '일치하는 항목이 없습니다';
const NO_GROUP = '';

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
  query,
  columnsOnly = false,
  anchor,
  onPick,
}: {
  query: string;
  columnsOnly?: boolean;
  anchor: string;
  onPick: (pick: QaTcSlashPick) => void;
}) {
  const items = qaTcSlashItems(query, columnsOnly);
  const panel = useRef<HTMLDivElement>(null);
  const listId = useId();
  useSlashPopover(panel);
  return (
    <div
      ref={panel}
      popover="manual"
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
              divide={group === QA_TC_TYPE_GROUP}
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
  divide,
  onPick,
}: {
  group: string;
  items: readonly QaTcSlashItem[];
  divide: boolean;
  onPick: (pick: QaTcSlashPick) => void;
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
          aria-selected={false}
          className={cx(
            'cursor-pointer rounded-sm px-2 py-1.5 text-left text-body-sm text-text hover:bg-surface-selected',
          )}
          onMouseDown={(event) => {
            event.preventDefault();
            onPick(item.pick);
          }}
        >
          {item.label}
        </div>
      ))}
    </div>
  );
}
