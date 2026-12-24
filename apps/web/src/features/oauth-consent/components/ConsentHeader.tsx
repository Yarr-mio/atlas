import { OAuthClientKind, type OAuthConsentContext } from '@polaris/schema';
import { Badge } from '@/ui';

function hostOf(raw: string): string {
  try {
    return new URL(raw).host;
  } catch {
    return raw;
  }
}

function clientBadge(client: OAuthConsentContext['client']): {
  label: string;
  tone: 'success' | 'neutral' | 'warning';
} {
  if (client.verified) {
    return { label: '확인된 앱', tone: 'success' };
  }
  if (client.kind === OAuthClientKind.enum.cimd) {
    return { label: '외부 메타데이터 앱', tone: 'neutral' };
  }
  return { label: '미확인 앱', tone: 'warning' };
}

/** OAuth 동의 화면 상단: 앱 이름 · 신뢰 배지 · 출처/이동 주소 */
export function ConsentHeader({
  client,
  redirectUri,
}: Pick<OAuthConsentContext, 'client' | 'redirectUri'>) {
  const badge = clientBadge(client);
  const clientHost =
    client.kind === OAuthClientKind.enum.cimd
      ? hostOf(client.clientId)
      : '동적 등록(DCR)';
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-control bg-accent text-h2 font-semibold text-text-inverse"
        >
          {client.clientName.slice(0, 1).toUpperCase()}
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-h2 font-semibold text-text">
              {client.clientName}
            </h1>
            <Badge tone={badge.tone}>{badge.label}</Badge>
          </div>
          <p className="text-caption text-text-secondary">
            Polaris Atlas 계정에 접근하려 합니다.
          </p>
        </div>
      </div>
      <dl className="flex flex-col gap-0.5 rounded-control border border-border-subtle bg-surface-subtle px-3 py-2 text-caption text-text-secondary">
        <div className="flex gap-1.5">
          <dt className="shrink-0 font-medium text-text">앱 출처:</dt>
          <dd className="truncate">{clientHost}</dd>
        </div>
        <div className="flex gap-1.5">
          <dt className="shrink-0 font-medium text-text">이동 주소:</dt>
          <dd className="truncate">{hostOf(redirectUri)}</dd>
        </div>
      </dl>
    </div>
  );
}
