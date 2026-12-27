import { lazy, Suspense } from 'react';
import type { QaIncidentDetailPageProps } from '@/features/qa/components/QaIncidentDetailPage';

const QaIncidentDetailChunk = lazy(async () => ({
  default: (await import('@/features/qa/components/QaIncidentDetailPage'))
    .QaIncidentDetailPage,
}));

/** 장애 리포트 문서, 첫 화면 JS에서 빼고 열 때 불러옴 */
export function LazyQaIncidentDetailPage(props: QaIncidentDetailPageProps) {
  return (
    <Suspense fallback={null}>
      <QaIncidentDetailChunk {...props} />
    </Suspense>
  );
}
