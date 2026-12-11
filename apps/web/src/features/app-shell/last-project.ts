import { createContext, useCallback, useContext, useState } from 'react';
import type { ProjectParams } from '@/features/app-shell/project-links';

function sameProject(a?: ProjectParams, b?: ProjectParams): boolean {
  return a?.ws === b?.ws && a?.projectKey === b?.projectKey;
}

export interface LastProject {
  /** 마지막으로 연 프로젝트. 잊게 한 프로젝트는 다시 열 때까지 비어 있다 */
  last: ProjectParams | undefined;
  forget: (project: ProjectParams) => void;
}

/** 프로젝트 밖 화면(B01 · 팀 설정 · 개인 설정)에서도 사이드바가 보일 직전 프로젝트를 기억한다 */
export function useLastProjectMemory(current?: ProjectParams): LastProject {
  const [seen, setSeen] = useState(current);
  const [last, setLast] = useState(current);
  if (!sameProject(current, seen)) {
    setSeen(current);
    if (current) {
      setLast(current);
    }
  }
  const forget = useCallback((project: ProjectParams) => {
    setLast((prev) => (sameProject(prev, project) ? undefined : prev));
  }, []);
  return { last, forget };
}

const ForgetProjectContext = createContext<(project: ProjectParams) => void>(
  () => undefined,
);

export const ForgetProjectProvider = ForgetProjectContext.Provider;

/** 프로젝트를 지운 화면이 앱 틀에 그 프로젝트를 잊게 한다 */
export function useForgetProject(): (project: ProjectParams) => void {
  return useContext(ForgetProjectContext);
}
