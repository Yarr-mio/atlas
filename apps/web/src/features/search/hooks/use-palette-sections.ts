import { useState } from 'react';
import { useSearchResults } from '@/features/search/hooks/use-search-results';
import {
  hasSearchHits,
  idleSections,
  type PaletteSection,
  resultSections,
} from '@/features/search/lib/palette-entries';
import {
  readRecentDocuments,
  recentInTeam,
} from '@/features/search/lib/recent-documents';

export interface PaletteView {
  sections: PaletteSection[];
  /** B04: 검색했는데 지금 프로젝트 · 다른 프로젝트 모두 결과가 없다 */
  noResults: boolean;
}

/** 검색어 → 팔레트 묶음. 입력 전은 최근 연 문서 + 명령(B02), 입력 후는 검색 결과(B03 · B04) */
export function usePaletteSections(
  ws: string,
  projectKey: string | undefined,
  query: string,
): PaletteView {
  const [recent] = useState(readRecentDocuments);
  const { data } = useSearchResults(ws, projectKey, query);
  if (query.trim() === '') {
    return {
      sections: idleSections(ws, recentInTeam(recent, ws)),
      noResults: false,
    };
  }
  if (!data) {
    return { sections: [], noResults: false };
  }
  return {
    sections: resultSections(ws, projectKey, query, data),
    noResults: !hasSearchHits(data),
  };
}
