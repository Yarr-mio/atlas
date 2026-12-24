import { createRoute } from '@tanstack/react-router';
import {
  LazyQaIncidentDetailPage,
  LazyQaIncidentListPage,
} from '@/features/qa';
import { qaRoute } from '@/routes/project-areas';

function QaIncidentsRoute() {
  const { ws, projectKey } = qaIncidentsRoute.useParams();
  return <LazyQaIncidentListPage ws={ws} projectKey={projectKey} />;
}

function QaIncidentDetailRoute() {
  const { ws, projectKey, incidentKey } = qaIncidentDetailRoute.useParams();
  return (
    <LazyQaIncidentDetailPage
      ws={ws}
      projectKey={projectKey}
      incidentKey={incidentKey}
    />
  );
}

/** 장애 리포트 목록 자리 */
export const qaIncidentsRoute = createRoute({
  getParentRoute: () => qaRoute,
  path: 'incidents',
  staticData: { crumb: '장애 리포트' },
  component: QaIncidentsRoute,
});

/** 장애 리포트 문서 자리 */
export const qaIncidentDetailRoute = createRoute({
  getParentRoute: () => qaRoute,
  path: 'incidents/$incidentKey',
  staticData: { crumb: '장애 리포트' },
  component: QaIncidentDetailRoute,
});
