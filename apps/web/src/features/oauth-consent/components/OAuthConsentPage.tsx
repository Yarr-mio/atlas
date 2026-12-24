import type {
  OAuthConsentContext,
  OAuthConsentDecisionInput,
} from '@polaris/schema';
import { useEffect, useState } from 'react';
import { AuthCard } from '@/features/auth';
import { oauthConsentApi } from '@/features/oauth-consent/api/api';
import { OAuthConsentView } from '@/features/oauth-consent/components/OAuthConsentView';
import { ApiError, errorMessage, HttpStatus } from '@/shared/api-client';

function useConsentLoader() {
  const [context, setContext] = useState<OAuthConsentContext | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const search = window.location.search;
    let active = true;
    oauthConsentApi
      .getContext(search)
      .then((data) => {
        if (active) {
          setContext(data);
        }
      })
      .catch((cause: unknown) => {
        if (!active) {
          return;
        }
        if (
          cause instanceof ApiError &&
          cause.status === HttpStatus.Unauthorized
        ) {
          window.location.assign(`/api/oauth/authorize${search}`);
          return;
        }
        setLoadError(
          errorMessage(cause, '올바르지 않은 OAuth 권한 요청입니다.'),
        );
      });
    return () => {
      active = false;
    };
  }, []);

  return { context, loadError };
}

/** /oauth/consent 컨테이너: 인가 맥락 로드 · 로그인 유도 · 승인/거부 리다이렉트 */
export function OAuthConsentPage() {
  const { context, loadError } = useConsentLoader();
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const runRedirect = (
    task: () => Promise<{ redirectTo: string }>,
    fallback: string,
  ) => {
    setBusy(true);
    setActionError(null);
    task()
      .then(({ redirectTo }) => window.location.assign(redirectTo))
      .catch((cause: unknown) => {
        setBusy(false);
        setActionError(errorMessage(cause, fallback));
      });
  };

  if (loadError) {
    return (
      <AuthCard title="요청을 확인할 수 없습니다">
        <p role="alert" className="text-body-sm text-text-danger">
          {loadError}
        </p>
      </AuthCard>
    );
  }
  if (!context) {
    return null;
  }
  return (
    <OAuthConsentView
      context={context}
      busy={busy}
      errorMessage={actionError}
      onDecision={(input: OAuthConsentDecisionInput) =>
        runRedirect(
          () => oauthConsentApi.decide(input),
          '권한 처리를 완료하지 못했습니다.',
        )
      }
      onSwitchAccount={() =>
        runRedirect(
          () =>
            oauthConsentApi.switchAccount(
              `/oauth/consent${window.location.search}`,
            ),
          '계정 전환에 실패했습니다.',
        )
      }
    />
  );
}

export default OAuthConsentPage;
