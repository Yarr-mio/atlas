import { createRoute } from '@tanstack/react-router';
import {
  LazyQaBugDetailPage,
  LazyQaBugListPage,
  parseQaBugKey,
  QA_BUG_KEY_KIND,
} from '@/features/qa';
import { qaRoute } from '@/routes/project-areas';

const INVALID_KEY = 'BUG 번호 형식이 올바르지 않습니다';

function QaBugsRoute() {
  const { ws, projectKey } = qaBugsRoute.useParams();
  return <LazyQaBugListPage ws={ws} projectKey={projectKey} />;
}

function QaBugDetailRoute() {
  const { ws, projectKey, bugKey } = qaBugDetailRoute.useParams();
  const parsed = parseQaBugKey(bugKey);
  if (parsed.kind === QA_BUG_KEY_KIND.invalid) {
    return (
      <p className="px-8 py-16 text-center text-body-sm text-text-tertiary">
        {INVALID_KEY}
      </p>
    );
  }
  return (
    <LazyQaBugDetailPage ws={ws} projectKey={projectKey} seq={parsed.seq} />
  );
}

/** L06 버그 리포트 목록 자리 */
export const qaBugsRoute = createRoute({
  getParentRoute: () => qaRoute,
  path: 'bugs',
  staticData: { crumb: '버그 리포트' },
  component: QaBugsRoute,
});

/** L07 버그 리포트 상세 자리 */
export const qaBugDetailRoute = createRoute({
  getParentRoute: () => qaRoute,
  path: 'bugs/$bugKey',
  staticData: { crumb: '버그 리포트' },
  component: QaBugDetailRoute,
});
