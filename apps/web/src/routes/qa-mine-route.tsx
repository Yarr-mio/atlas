import { createRoute } from '@tanstack/react-router';
import { QaMinePage } from '@/features/qa';
import { qaRoute } from '@/routes/project-areas';

function QaMineRoute() {
  const { ws, projectKey } = qaMineRoute.useParams();
  return <QaMinePage ws={ws} projectKey={projectKey} />;
}

/** L12 내 할 일 */
export const qaMineRoute = createRoute({
  getParentRoute: () => qaRoute,
  path: 'mine',
  staticData: { crumb: '내 할 일' },
  component: QaMineRoute,
});
