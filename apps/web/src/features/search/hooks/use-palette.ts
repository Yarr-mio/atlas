import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useActiveEntry } from '@/features/search/hooks/use-active-entry';
import { usePaletteSections } from '@/features/search/hooks/use-palette-sections';
import type { PaletteEntry } from '@/features/search/lib/palette-entries';

/** 팔레트 상태: 검색어 · 펼친 묶음 · 고른 줄. 줄을 열면 팔레트를 닫고 그 주소로 간다 */
export function usePalette(
  ws: string,
  projectKey: string | undefined,
  onClose: () => void,
) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const { sections, noResults, pending, failed } = usePaletteSections(
    ws,
    projectKey,
    query,
  );
  const visible = sections.map((section) =>
    expanded.has(section.id)
      ? [...section.entries, ...section.more]
      : section.entries,
  );
  const open = (entry: PaletteEntry) => {
    onClose();
    void navigate(entry.link);
  };
  const active = useActiveEntry(visible.flat(), open, !pending);
  const expand = (sectionId: string) =>
    setExpanded(new Set(expanded).add(sectionId));

  return {
    query,
    setQuery,
    sections,
    visible,
    noResults,
    failed,
    expanded,
    expand,
    open,
    ...active,
  };
}
