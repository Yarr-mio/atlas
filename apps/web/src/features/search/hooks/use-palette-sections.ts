import { useState } from 'react';
import { useProjects } from '@/features/project';
import { useSearchResults } from '@/features/search/hooks/use-search-results';
import {
  failedSections,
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
  /** 보이는 줄이 아직 지금 검색어의 결과가 아니라 Enter로 열지 않는다 */
  pending: boolean;
  /** 검색 요청이 실패했다. 결과 대신 오류 안내 + 이름이 맞는 명령만 보인다 */
  failed: boolean;
}

/** 이 팀에 지금 있는 프로젝트 키. 목록을 받기 전에는 비어 있다(지운 프로젝트의 최근 문서가 잠깐 보이지 않게) */
function useLiveProjectKeys(ws: string): ReadonlySet<string> {
  const { data } = useProjects(ws);
  return new Set(data?.map((project) => project.key));
}

/** 검색어 → 팔레트 묶음. 입력 전은 최근 연 문서 + 명령(B02), 입력 후는 검색 결과(B03 · B04) */
export function usePaletteSections(
  ws: string,
  projectKey: string | undefined,
  query: string,
): PaletteView {
  const [recent] = useState(readRecentDocuments);
  const liveProjectKeys = useLiveProjectKeys(ws);
  const { data, pending, failed } = useSearchResults(ws, projectKey, query);
  if (query.trim() === '') {
    return {
      sections: idleSections(ws, recentInTeam(recent, ws, liveProjectKeys)),
      noResults: false,
      pending: false,
      failed: false,
    };
  }
  if (failed) {
    return {
      sections: failedSections(ws, query),
      noResults: false,
      pending: false,
      failed: true,
    };
  }
  if (!data) {
    return { sections: [], noResults: false, pending: true, failed: false };
  }
  return {
    sections: resultSections(ws, projectKey, query, data),
    noResults: !pending && !hasSearchHits(data),
    pending,
    failed: false,
  };
}
