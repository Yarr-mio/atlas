import { QaBugActivityType, type QaBugActivity } from '@polaris/schema';
import { CommentBody } from '@/features/comments';
import {
  bugChangeValue,
  QA_BUG_CHANGE_LABEL,
  QA_BUG_ENV_LABEL,
} from '@/features/qa/lib/bug-labels';
import { bugRecentLabel } from '@/features/qa/lib/bug-time';

const ENV_VIA = new Set<string>(Object.values(QA_BUG_ENV_LABEL));

function viaLabel(via: string | null): string {
  if (!via) {
    return '';
  }
  return ENV_VIA.has(via) ? ` · 환경 ${via}` : ` · via ${via}`;
}

/** 보완, 긴급 조치, 심각도와 담당 파트 수정의 이전 값과 바뀐 값 */
function Changes({ item }: { item: QaBugActivity }) {
  const { detail } = item;
  if (
    detail?.type !== QaBugActivityType.Supplement &&
    detail?.type !== QaBugActivityType.UrgentAction &&
    detail?.type !== QaBugActivityType.Triage
  ) {
    return null;
  }
  const showEmpty = detail.type === QaBugActivityType.Triage;
  return (
    <dl className="mt-1 flex flex-col gap-2 rounded-control bg-surface-muted px-3 py-2">
      {detail.changes.map(({ field, before, after }) => (
        <div key={field} className="flex flex-col gap-0.5">
          <dt className="text-caption text-text-tertiary">
            {QA_BUG_CHANGE_LABEL[field]}
          </dt>
          {(before !== null || showEmpty) && (
            <dd className="text-body-sm break-words whitespace-pre-wrap text-text-secondary">
              이전: {bugChangeValue(field, before)}
            </dd>
          )}
          <dd className="text-body-sm break-words whitespace-pre-wrap text-text">
            변경: {bugChangeValue(field, after)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** 원형 점과 세로선 기록, 멘션 강조 */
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
              <span className="text-caption text-text-tertiary">
                <span className="font-medium text-text">{item.actor.name}</span>
                {`${viaLabel(item.via)} · ${bugRecentLabel(item.createdAt)}`}
              </span>
              <CommentBody body={item.body} />
              <Changes item={item} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
