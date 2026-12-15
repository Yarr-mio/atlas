import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  forgetProject,
  readRecentProjects,
  rememberProject,
  sameProject,
  writeRecentProjects,
} from '@/features/app-shell/lib/last-project-storage';
import type { ProjectParams } from '@/features/app-shell/lib/project-links';
import { useProjects } from '@/features/project';

export interface LastProject {
  /** 팀마다 마지막으로 연 프로젝트, 최근 것이 앞. 잊게 한 프로젝트는 다시 열 때까지 빠진다 */
  recent: ProjectParams[];
  forget: (project: ProjectParams) => void;
}

/**
 * 프로젝트 밖 화면(B01 · 팀 설정 · 개인 설정)에서도 사이드바가 보일 직전 프로젝트를 기억한다.
 * 새로고침 · 주소 직접 입력 뒤에도 남도록 브라우저 저장소에 쓴다(#55)
 */
export function useLastProjectMemory(current?: ProjectParams): LastProject {
  const [recent, setRecent] = useState(readRecentProjects);
  const [seen, setSeen] = useState<ProjectParams>();
  if (!sameProject(current, seen)) {
    setSeen(current);
    if (current) {
      setRecent((prev) => rememberProject(prev, current));
    }
  }
  useEffect(() => writeRecentProjects(recent), [recent]);
  const forget = useCallback((project: ProjectParams) => {
    setRecent((prev) => forgetProject(prev, project));
  }, []);
  return { recent, forget };
}

/**
 * 그 팀에서 마지막으로 연 프로젝트. 팀 프로젝트 목록으로 확인한 뒤에만 보이고,
 * 목록에 없으면(지움 · 권한 잃음) 잊는다. ws가 없으면 읽지 않는다
 */
export function useRememberedProject(
  ws: string | undefined,
  { recent, forget }: LastProject,
): ProjectParams | undefined {
  const remembered = recent.find((item) => item.ws === ws);
  const { data: projects } = useProjects(remembered?.ws);
  const exists =
    projects?.some((item) => item.key === remembered?.projectKey) ?? false;
  const gone = remembered !== undefined && projects !== undefined && !exists;
  useEffect(() => {
    if (gone) {
      forget(remembered);
    }
  }, [gone, remembered, forget]);
  return exists ? remembered : undefined;
}

const ForgetProjectContext = createContext<(project: ProjectParams) => void>(
  () => undefined,
);

export const ForgetProjectProvider = ForgetProjectContext.Provider;

/** 프로젝트를 지운 화면이 앱 틀에 그 프로젝트를 잊게 한다 */
export function useForgetProject(): (project: ProjectParams) => void {
  return useContext(ForgetProjectContext);
}
