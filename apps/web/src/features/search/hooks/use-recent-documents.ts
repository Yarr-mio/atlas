import { type PlanningKind } from '@polaris/schema';
import { useEffect } from 'react';
import {
  readRecentDocuments,
  rememberDocument,
  writeRecentDocuments,
} from '@/features/search/lib/recent-documents';

/** 기획 문서를 열면 최근 연 문서에 남긴다(⌘K 빈 상태, IA-5) */
export function useRememberRecentDocument(
  ws: string,
  projectKey: string,
  kind: PlanningKind,
): void {
  useEffect(() => {
    writeRecentDocuments(
      rememberDocument(readRecentDocuments(), { ws, projectKey, kind }),
    );
  }, [ws, projectKey, kind]);
}
