import type { QaCase, QaCaseActivity } from '@polaris/schema';
import type { ReactNode } from 'react';
import { QaCompletionConditions } from '@/features/qa/components/QaCompletionConditions';
import { QaRoundTable } from '@/features/qa/components/QaRoundTable';
import {
  type QaCompletionScope,
  useQaCompletion,
} from '@/features/qa/hooks/use-qa-completion';
import { bugRecentLabel } from '@/features/qa/lib/bug-time';
import {
  currentRequest,
  QA_ACTIVITY_LABEL,
} from '@/features/qa/lib/completion';
import { errorMessage } from '@/shared/api-client';
import { Skeleton } from '@/ui';

const LOADING = '완료 조건을 불러오는 중';
const LOAD_FAILED = '완료 조건을 불러오지 못했습니다.';
const NO_MEMO = '남은 문제 없음';
const NO_ACTIVITY = '아직 기록이 없습니다';

function activityMeta({ type, actor, createdAt }: QaCaseActivity): string {
  return `${QA_ACTIVITY_LABEL[type]} · ${actor.name} · ${bugRecentLabel(createdAt)}`;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-body font-medium text-text">{title}</h2>
      {children}
    </section>
  );
}

function RemainingIssues({ request }: { request: QaCaseActivity }) {
  return (
    <Section title="남은 문제">
      <div className="flex flex-col gap-1 rounded-control bg-surface-muted px-4 py-3">
        <p className="text-body-sm break-words whitespace-pre-wrap text-text">
          {request.memo ?? NO_MEMO}
        </p>
        <p className="text-caption text-text-tertiary">
          {activityMeta(request)}
        </p>
      </div>
    </Section>
  );
}

function History({ activities }: { activities: readonly QaCaseActivity[] }) {
  return (
    <Section title="기록">
      {activities.length === 0 ? (
        <p className="text-body-sm text-text-tertiary">{NO_ACTIVITY}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {activities.map((activity) => (
            <li key={activity.id} className="flex flex-col gap-0.5">
              <span className="text-caption text-text-tertiary">
                {activityMeta(activity)}
              </span>
              {activity.memo !== null && (
                <span className="text-body-sm break-words whitespace-pre-wrap text-text">
                  {activity.memo}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

/** L09 완료 조건, 회차별 결과, 남은 문제, 완료 요청과 확인 기록 */
export function QaProgressTab({
  item,
  scope,
}: {
  item: QaCase;
  scope: QaCompletionScope;
}) {
  const { data, error } = useQaCompletion(scope);
  if (!data) {
    return error ? (
      <p role="alert" className="text-body-sm text-text-danger">
        {errorMessage(error, LOAD_FAILED)}
      </p>
    ) : (
      <div aria-busy="true" aria-label={LOADING}>
        <Skeleton className="h-22 w-full rounded-control" />
      </div>
    );
  }
  const request = currentRequest(item.status, data.activities);
  return (
    <div className="flex flex-col gap-6">
      <Section title="완료 조건">
        <QaCompletionConditions completion={data} />
      </Section>
      <Section title="회차별 결과">
        <QaRoundTable
          rounds={data.rounds}
          ws={scope.ws}
          projectKey={scope.projectKey}
        />
      </Section>
      {request && <RemainingIssues request={request} />}
      <History activities={data.activities} />
    </div>
  );
}
