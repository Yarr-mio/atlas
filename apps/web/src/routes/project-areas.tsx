import { createRoute, notFound, useNavigate } from '@tanstack/react-router';
import {
  AREA_TITLE,
  isPlanningKind,
  OnHoldNotice,
  useForgetProject,
  useTeamName,
} from '@/features/app-shell';
import { ProjectSettingsPage } from '@/features/project';
import { projectRoute } from '@/routes/project';

function EmptyBody() {
  return null;
}

export const planningRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'planning/$kind',
  staticData: { area: 'planning', crumb: AREA_TITLE.planning },
  beforeLoad: ({ params }) => {
    if (!isPlanningKind(params.kind)) {
      notFound({ throw: true });
    }
  },
  component: EmptyBody,
});

export const devDocsRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'docs',
  staticData: { area: 'dev', crumb: AREA_TITLE.dev },
  component: EmptyBody,
});

/** QA 화면 보류 중(IA-3): /qa 아래 모든 경로가 안내 하나 */
export const qaRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'qa/$',
  staticData: { area: 'qa', crumb: AREA_TITLE.qa },
  component: OnHoldNotice,
});

export const trashRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'trash',
  staticData: { crumb: '휴지통' },
  component: EmptyBody,
});

function ProjectSettingsRoute() {
  const { ws, projectKey } = projectSettingsRoute.useParams();
  const navigate = useNavigate();
  const forgetProject = useForgetProject();
  return (
    <ProjectSettingsPage
      ws={ws}
      projectKey={projectKey}
      teamName={useTeamName(ws)}
      onDeleted={() => {
        forgetProject({ ws, projectKey });
        void navigate({ to: '/w/$ws/projects', params: { ws }, replace: true });
      }}
    />
  );
}

/** F08 */
export const projectSettingsRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: 'settings',
  staticData: { crumb: '프로젝트 설정' },
  component: ProjectSettingsRoute,
});
