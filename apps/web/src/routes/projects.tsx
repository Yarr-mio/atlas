import { createRoute, useNavigate } from '@tanstack/react-router';
import { useTeamName } from '@/features/app-shell';
import { CreateProjectPage, ProjectListPage } from '@/features/project';
import { authedRoute } from '@/routes/authed';

function ProjectListRoute() {
  const { ws } = projectListRoute.useParams();
  return <ProjectListPage ws={ws} teamName={useTeamName(ws)} />;
}

function CreateProjectRoute() {
  const { ws } = createProjectRoute.useParams();
  const navigate = useNavigate();
  return (
    <CreateProjectPage
      ws={ws}
      onCreated={(projectKey) =>
        void navigate({
          to: '/w/$ws/p/$projectKey',
          params: { ws, projectKey },
        })
      }
    />
  );
}

/** B01 */
export const projectListRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: 'w/$ws/projects',
  component: ProjectListRoute,
});

/** A05 */
export const createProjectRoute = createRoute({
  getParentRoute: () => authedRoute,
  path: 'w/$ws/projects/new',
  component: CreateProjectRoute,
});
