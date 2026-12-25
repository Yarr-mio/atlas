import {
  type QaBugList,
  type QaBugListQuery,
  type QaIncidentBug,
  type QaIncidentDetail,
  QaBugListFilter,
  QaBugStatus,
} from '@polaris/schema';
import { useQueryClient } from '@tanstack/react-query';
import { useProject } from '@/features/project';
import { qaBugsKey, useQaBugs } from '@/features/qa/hooks/use-qa-bugs';

const ALL_BUGS: QaBugListQuery = { filter: QaBugListFilter.enum.all };

/** 연결한 리포트의 지금 제목, 찾지 못하면 연결할 때의 제목 */
function withCurrentTitles(
  bugs: readonly QaIncidentBug[],
  list: QaBugList | undefined,
): QaIncidentBug[] {
  const titles = new Map(list?.items.map(({ id, title }) => [id, title]));
  return bugs.map((bug) => ({
    ...bug,
    title: titles.get(bug.bugId) ?? bug.title,
  }));
}

/** 연결 후보와 지금 제목을 읽을 프로젝트의 버그 리포트, 작성 중은 후보에서 제외 */
export function useIncidentBugList(
  ws: string,
  projectKey: string,
  enabled: boolean,
) {
  const project = useProject(ws, projectKey);
  const list = useQaBugs(
    ws,
    projectKey,
    enabled ? project.data?.id : undefined,
    ALL_BUGS,
  );
  return {
    named: (bugs: readonly QaIncidentBug[]) =>
      withCurrentTitles(bugs, list.data),
    candidates: (list.data?.items ?? []).filter(
      ({ status }) => status !== QaBugStatus.enum.drafting,
    ),
    pending: list.isPending,
    failed: list.isError,
  };
}

/** 화면이 읽어 둔 지금 제목으로 바꾼 내용, 파일과 화면의 제목 일치 */
export function useNamedIncident(ws: string, projectKey: string) {
  const client = useQueryClient();
  const projectId = useProject(ws, projectKey).data?.id;
  return (item: QaIncidentDetail): QaIncidentDetail => {
    const list =
      projectId === undefined
        ? undefined
        : client.getQueryData<QaBugList>(qaBugsKey(ws, projectId, ALL_BUGS));
    return {
      ...item,
      content: {
        ...item.content,
        bugs: withCurrentTitles(item.content.bugs, list),
      },
    };
  };
}
