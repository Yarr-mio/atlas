import { useParams } from '@tanstack/react-router';
import { Search } from 'lucide-react';
import { useCallback, useState } from 'react';
import { SearchPalette } from '@/features/search/components/SearchPalette';
import { useSearchShortcut } from '@/features/search/hooks/use-search-shortcut';

/** 상단 바 `Atlas에서 검색 ⌘K` 입구 + ⌘K 단축키(IA-6). 팀이 없으면(개인 설정) 찾을 곳이 없어 막아 둔다 */
export function SearchCommand() {
  const { ws, projectKey } = useParams({ strict: false });
  const [open, setOpen] = useState(false);
  const openPalette = useCallback(() => {
    if (ws) {
      setOpen(true);
    }
  }, [ws]);
  useSearchShortcut(openPalette);

  return (
    <>
      <button
        type="button"
        disabled={!ws}
        onClick={openPalette}
        aria-keyshortcuts="Meta+K Control+K"
        className="flex h-8 w-65 items-center gap-2 rounded-control border border-border bg-surface px-3 text-body-sm text-text-placeholder hover:bg-surface-hover disabled:cursor-not-allowed"
      >
        <Search aria-hidden className="size-4 text-icon-subtle" />
        Atlas에서 검색 (⌘ K)
      </button>
      {open && ws && (
        <SearchPalette
          ws={ws}
          projectKey={projectKey}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
