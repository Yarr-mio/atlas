import { createRoute } from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
import { rootRoute } from '@/routes/root';

const OAuthConsentPage = lazy(
  () => import('@/features/oauth-consent/components/OAuthConsentPage'),
);

function OAuthConsentRoute() {
  return (
    <Suspense fallback={null}>
      <OAuthConsentPage />
    </Suspense>
  );
}

/** J03 OAuth 2.1 동의 화면 (앱 틀 밖 독립 페이지, 지연 로딩) */
export const oauthConsentRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/oauth/consent',
  component: OAuthConsentRoute,
});
