import type { QaBugActivity } from '@polaris/schema';
import { QA_BUG_ENV_LABEL } from '@/features/qa/lib/bug-labels';
import { bugRecentLabel } from '@/features/qa/lib/bug-time';

const ENV_VIA = new Set<string>(Object.values(QA_BUG_ENV_LABEL));

function viaLabel(via: string | null): string {
  if (!via) {
    return '';
  }
  return ENV_VIA.has(via) ? ` · ${via}` : ` · via ${via}`;
}

function meta(item: QaBugActivity): string {
  return `${item.actor.name}${viaLabel(item.via)} · ${bugRecentLabel(item.createdAt)}`;
}

/** 원형 점과 세로선 기록 */
export function QaBugTimeline({ items }: { items: readonly QaBugActivity[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-caption text-text-tertiary">기록</h2>
      <ol className="flex flex-col">
        {items.map((item, index) => (
          <li key={item.id} className="flex gap-3">
            <div className="flex w-3 flex-col items-center">
              <span className="mt-1.5 size-2 rounded-full border border-border bg-surface" />
              {index < items.length - 1 && (
                <span className="w-px flex-1 bg-border-subtle" />
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 pb-4">
              <p className="text-caption text-text-tertiary">{meta(item)}</p>
              <p className="whitespace-pre-wrap text-body-sm text-text">
                {item.body}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
