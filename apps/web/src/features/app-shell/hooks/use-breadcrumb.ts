import { useMatches, useParams } from '@tanstack/react-router';
import {
  isPlanningKind,
  PLANNING_KIND_LABEL,
} from '@/features/app-shell/lib/areas';

/** 상단 바 경로 자리: 라우트 staticData.crumb + 기획 문서 종류. 개발 문서 경로(레포 · 브랜치 · 카테고리)는 웨이브 11 */
export function useBreadcrumb(): string[] {
  const crumbs = useMatches({
    select: (matches) =>
      matches.flatMap((match) =>
        match.staticData.crumb ? [match.staticData.crumb] : [],
      ),
    structuralSharing: true,
  });
  const { kind } = useParams({ strict: false });
  return isPlanningKind(kind) ? [...crumbs, PLANNING_KIND_LABEL[kind]] : crumbs;
}
