import type { ProjectParams } from '@/features/app-shell/lib/project-links';

/** 팀마다 마지막으로 연 프로젝트. 기기별 값이라 브라우저 저장소에 둔다(ST-9) */
const STORAGE_KEY = 'polaris.recent-projects';

export function sameProject(a?: ProjectParams, b?: ProjectParams): boolean {
  return a?.ws === b?.ws && a?.projectKey === b?.projectKey;
}

function isProjectParams(value: unknown): value is ProjectParams {
  return (
    typeof value === 'object' &&
    value !== null &&
    'ws' in value &&
    typeof value.ws === 'string' &&
    'projectKey' in value &&
    typeof value.projectKey === 'string'
  );
}

/** 저장된 글 → 최근 프로젝트 목록. 없거나 깨졌으면 빈 목록 */
export function parseRecentProjects(raw: string | null): ProjectParams[] {
  if (raw === null) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .filter(isProjectParams)
          .map(({ ws, projectKey }) => ({ ws, projectKey }))
      : [];
  } catch {
    return [];
  }
}

/** 연 프로젝트를 맨 앞에 둔다. 팀마다 하나만 남긴다 */
export function rememberProject(
  recent: ProjectParams[],
  project: ProjectParams,
): ProjectParams[] {
  return [project, ...recent.filter((item) => item.ws !== project.ws)];
}

export function forgetProject(
  recent: ProjectParams[],
  project: ProjectParams,
): ProjectParams[] {
  return recent.some((item) => sameProject(item, project))
    ? recent.filter((item) => !sameProject(item, project))
    : recent;
}

export function readRecentProjects(): ProjectParams[] {
  try {
    return parseRecentProjects(localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

/** 저장소를 쓸 수 없으면(사생활 보호 모드 등) 이 탭에서만 기억한다 */
export function writeRecentProjects(recent: ProjectParams[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recent));
  } catch {
    return;
  }
}
