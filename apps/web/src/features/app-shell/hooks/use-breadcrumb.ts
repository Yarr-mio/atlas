import { useMatches, useParams } from '@tanstack/react-router';
import {
  isPlanningKind,
  PLANNING_KIND_LABEL,
} from '@/features/app-shell/lib/areas';

/** 상단 바 경로: 라우트 crumb + 기획 문서 종류 · QA 번호. 개발 문서 레포/브랜치/카테고리는 문서 화면이 useTopBarCrumbs로 더한다 */
export function useBreadcrumb(): string[] {
  const crumbs = useMatches({
    select: (matches) =>
      matches.flatMap((match) =>
        match.staticData.crumb ? [match.staticData.crumb] : [],
      ),
    structuralSharing: true,
  });
  const { kind, qaKey } = useParams({ strict: false });
  if (isPlanningKind(kind)) {
    return [...crumbs, PLANNING_KIND_LABEL[kind]];
  }
  return typeof qaKey === 'string' && qaKey.startsWith('QA-')
    ? [...crumbs, qaKey]
    : crumbs;
}
