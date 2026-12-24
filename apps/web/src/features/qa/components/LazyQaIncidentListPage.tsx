import { lazy, Suspense } from 'react';
import type { QaIncidentListPageProps } from '@/features/qa/components/QaIncidentListPage';

const QaIncidentListChunk = lazy(async () => ({
  default: (await import('@/features/qa/components/QaIncidentListPage'))
    .QaIncidentListPage,
}));

/** 장애 리포트 목록, 첫 화면 JS에서 빼고 열 때 불러옴 */
export function LazyQaIncidentListPage(props: QaIncidentListPageProps) {
  return (
    <Suspense fallback={null}>
      <QaIncidentListChunk {...props} />
    </Suspense>
  );
}
