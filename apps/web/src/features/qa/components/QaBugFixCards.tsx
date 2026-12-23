import type { QaBugFix } from '@polaris/schema';
import { QA_BUG_ENV_LABEL } from '@/features/qa/lib/bug-labels';
import { bugRecentLabel } from '@/features/qa/lib/bug-time';

function deployLine(fix: QaBugFix): string | null {
  const links = fix.links.map((link) => link.label).join(' · ');
  const parts = [links, fix.deploy].filter((part) => part && part !== '');
  return parts.length > 0 ? parts.join(' · ') : null;
}

function failLine(fix: QaBugFix): string | null {
  if (!fix.failMemo || !fix.failBy) {
    return null;
  }
  const env = fix.failEnvironment
    ? ` · ${QA_BUG_ENV_LABEL[fix.failEnvironment]}`
    : '';
  return `${fix.round}차 재검증 실패${env} · ${fix.failBy.name}: ${fix.failMemo}`;
}

function fixMeta(fix: QaBugFix): string {
  const via = fix.via ? ` · via ${fix.via}` : '';
  return `${bugRecentLabel(fix.createdAt)} · ${fix.createdBy.name}${via}`;
}

/** 회차별 해결 카드, 추가 조치는 표시하지 않음 */
export function QaBugFixCards({ fixes }: { fixes: readonly QaBugFix[] }) {
  if (fixes.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3">
      {fixes.map((fix) => (
        <article
          key={fix.id}
          className="flex flex-col gap-2 rounded-card bg-surface-muted px-4 py-3"
        >
          <header className="flex flex-wrap items-baseline gap-2">
            <h2 className="text-body-sm font-semibold text-text">
              {fix.round}차 해결
            </h2>
            <p className="text-caption text-text-tertiary">{fixMeta(fix)}</p>
          </header>
          <p className="text-body-sm text-text">원인: {fix.cause}</p>
          <p className="text-body-sm text-text">조치: {fix.action}</p>
          {deployLine(fix) && (
            <p className="text-body-sm text-text">배포: {deployLine(fix)}</p>
          )}
          {failLine(fix) && (
            <p className="text-body-sm text-text">{failLine(fix)}</p>
          )}
        </article>
      ))}
    </div>
  );
}
