import { useId } from 'react';
import { NoResults } from '@/features/search/components/NoResults';
import { SearchFailed } from '@/features/search/components/SearchFailed';
import { PaletteGroup } from '@/features/search/components/PaletteGroup';
import { PaletteFooter } from '@/features/search/components/PaletteFooter';
import { PaletteInput } from '@/features/search/components/PaletteInput';
import { usePalette } from '@/features/search/hooks/use-palette';
import type { PaletteEntry } from '@/features/search/lib/palette-entries';
import { useModalDialog } from '@/ui/useModalDialog';

export interface SearchPaletteProps {
  ws: string;
  projectKey: string | undefined;
  onClose: () => void;
}

/** B02 ~ B04 ⌘K 팔레트. 고르면 그 문서(항목이면 그 항목 주소)로 간다 */
export function SearchPalette({ ws, projectKey, onClose }: SearchPaletteProps) {
  const ref = useModalDialog(true);
  const listId = useId();
  const palette = usePalette(ws, projectKey, onClose);
  const optionId = (entry: PaletteEntry) => `${listId}-${entry.id}`;

  return (
    <dialog
      ref={ref}
      aria-label="Atlas에서 검색"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className="mx-auto mt-18 mb-auto w-[min(600px,calc(100vw-32px))] overflow-hidden rounded-modal bg-surface p-0 text-text shadow-modal backdrop:bg-surface-overlay"
    >
      <PaletteInput
        listId={listId}
        activeOptionId={
          palette.activeId === undefined
            ? undefined
            : `${listId}-${palette.activeId}`
        }
        value={palette.query}
        onChange={palette.setQuery}
        onKeyDown={palette.onKeyDown}
      />
      <div
        id={listId}
        role="listbox"
        aria-label="검색 결과"
        className="max-h-[min(460px,60vh)] overflow-y-auto p-2 empty:hidden"
      >
        {palette.noResults && <NoResults query={palette.query} />}
        {palette.failed && <SearchFailed />}
        {palette.sections.map((section, index) => (
          <PaletteGroup
            key={section.id}
            section={section}
            entries={palette.visible[index] ?? []}
            separated={index > 0 || palette.noResults || palette.failed}
            query={palette.query}
            optionId={optionId}
            activeId={palette.activeId}
            onHover={(entry) => palette.setActiveId(entry.id)}
            onOpen={palette.open}
            onExpand={
              section.more.length > 0 && !palette.expanded.has(section.id)
                ? () => palette.expand(section.id)
                : undefined
            }
          />
        ))}
      </div>
      <PaletteFooter />
    </dialog>
  );
}
