import { useMatches } from '@tanstack/react-router';
import type { ProjectParams } from '@/features/app-shell/lib/project-links';

const ALL_PROJECTS = '모든 프로젝트';

/** 상단 바 프로젝트 전환 글자: B01과 프로젝트가 정해지지 않은 화면은 "모든 프로젝트"(피그마 B01) */
export function useSwitcherLabel(project: ProjectParams | undefined): string {
  const onProjectList = useMatches({
    select: (matches) => matches.some((match) => match.staticData.allProjects),
  });
  return onProjectList || !project ? ALL_PROJECTS : project.projectKey;
}
