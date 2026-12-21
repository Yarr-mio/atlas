import { lazy, Suspense } from 'react';
import type { DevDocScreenProps } from '@/features/dev-docs/components/DevDocScreen';

/** 문서 화면(머리 · 편집기)은 첫 묶음에 넣지 않고 처음 열 때 받는다 */
const LazyDevDocScreen = lazy(async () => ({
  default: (await import('@/features/dev-docs/components/DevDocScreen'))
    .DevDocScreen,
}));

export type DevDocPageProps = DevDocScreenProps;

export function DevDocPage(props: DevDocPageProps) {
  return (
    <Suspense fallback={null}>
      <LazyDevDocScreen {...props} />
    </Suspense>
  );
}
