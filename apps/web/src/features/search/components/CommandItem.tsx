import { EntryIconView } from '@/features/search/components/EntryIconView';
import { Highlighted } from '@/features/search/components/Highlighted';
import type { PaletteEntry } from '@/features/search/lib/palette-entries';
import { cx } from '@/ui';

export interface CommandItemProps {
  id: string;
  entry: PaletteEntry;
  query: string;
  active: boolean;
  onHover: () => void;
  onOpen: () => void;
}

/** Command/Item: 아이콘 · 제목(일치 글자 굵게) · Meta · Kind. 고른 줄은 surface/selected + 아이콘 accent */
export function CommandItem({
  id,
  entry,
  query,
  active,
  onHover,
  onOpen,
}: CommandItemProps) {
  return (
    <div
      id={id}
      role="option"
      aria-selected={active}
      onMouseMove={onHover}
      onClick={onOpen}
      className={cx(
        'flex h-9 cursor-pointer items-center gap-2.5 rounded-control px-2 text-body-sm',
        active && 'bg-surface-selected',
      )}
    >
      <span
        className={cx(
          'flex shrink-0 [&_svg]:size-4',
          active ? 'text-icon-accent' : 'text-icon-subtle',
        )}
      >
        <EntryIconView icon={entry.icon} />
      </span>
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="truncate text-text">
          <Highlighted text={entry.title} query={query} />
        </span>
        {entry.meta && (
          <span className="shrink-0 truncate text-caption text-text-tertiary">
            {entry.meta}
          </span>
        )}
      </span>
      <span className="shrink-0 text-caption text-text-tertiary">
        {entry.kind}
      </span>
    </div>
  );
}
