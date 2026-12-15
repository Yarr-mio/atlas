import { PlanningKind as PlanningKindSchema } from '@polaris/schema';

export const APP_AREAS = ['planning', 'dev', 'qa'] as const;
export type AppArea = (typeof APP_AREAS)[number];

export const DEFAULT_AREA: AppArea = 'planning';

export const AREA_LABEL: Record<AppArea, string> = {
  planning: '기획',
  dev: '개발',
  qa: 'QA',
};

export const AREA_TITLE: Record<AppArea, string> = {
  planning: '기획 문서',
  dev: '개발 문서',
  qa: 'QA',
};

export const PLANNING_KINDS = PlanningKindSchema.options;
export type PlanningKind = (typeof PLANNING_KINDS)[number];

export const DEFAULT_PLANNING_KIND: PlanningKind = 'prd';

export const PLANNING_KIND_LABEL: Record<PlanningKind, string> = {
  prd: 'PRD',
  ia: 'IA',
  policy: '정책 정의표',
  flow: '사용자 흐름',
  screens: '화면 설계',
};

export function isPlanningKind(value: unknown): value is PlanningKind {
  return PLANNING_KINDS.some((kind) => kind === value);
}

declare module '@tanstack/react-router' {
  interface StaticDataRouteOption {
    area?: AppArea;
    crumb?: string;
    /** B01: 상단 바 프로젝트 전환 글자가 "모든 프로젝트" */
    allProjects?: boolean;
  }
}
