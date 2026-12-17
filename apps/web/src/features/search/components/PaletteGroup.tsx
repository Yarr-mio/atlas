import { CommandItem } from '@/features/search/components/CommandItem';
import type {
  PaletteEntry,
  PaletteSection,
} from '@/features/search/lib/palette-entries';

export interface PaletteGroupProps {
  section: PaletteSection;
  entries: readonly PaletteEntry[];
  separated: boolean;
  query: string;
  optionId: (entry: PaletteEntry) => string;
  activeId: string | undefined;
  onHover: (entry: PaletteEntry) => void;
  onOpen: (entry: PaletteEntry) => void;
  onExpand: (() => void) | undefined;
}

/** 묶음 머리(Menu/SectionLabel) + 줄들 + 남은 결과 더 보기 */
export function PaletteGroup({
  section,
  entries,
  separated,
  query,
  optionId,
  activeId,
  onHover,
  onOpen,
  onExpand,
}: PaletteGroupProps) {
  return (
    <div role="group" aria-label={section.label}>
      {separated && (
        <div role="separator" className="py-1">
          <div className="h-px bg-border-subtle" />
        </div>
      )}
      <div className="flex h-7 items-center px-2 text-caption font-semibold text-text-tertiary">
        {section.label}
      </div>
      {entries.map((entry) => (
        <CommandItem
          key={entry.id}
          id={optionId(entry)}
          entry={entry}
          query={query}
          active={entry.id === activeId}
          onHover={() => onHover(entry)}
          onOpen={() => onOpen(entry)}
        />
      ))}
      {onExpand && (
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onExpand}
          className="flex h-7 w-full items-center pl-9 text-caption text-text-accent hover:underline"
        >
          결과 {section.more.length}개 더 보기
        </button>
      )}
    </div>
  );
}
