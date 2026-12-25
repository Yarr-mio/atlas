import type { QaCompletion } from '@polaris/schema';
import { blockerDetail, openBugDetail } from '@/features/qa/lib/completion';
import { Badge } from '@/ui';

const BLOCKER_LABEL = '배포 차단 TC 모두 통과';
const BUG_LABEL = '열린 Critical · Major 리포트 없음';

function ConditionRow({
  met,
  label,
  detail,
}: {
  met: boolean;
  label: string;
  detail: string | null;
}) {
  return (
    <li className="flex min-h-11 flex-wrap items-center border-b border-border-subtle py-2 last:border-b-0">
      <span className="w-24 shrink-0 px-3">
        <Badge tone={met ? 'success' : 'danger'}>
          {met ? '충족' : '미충족'}
        </Badge>
      </span>
      <span className="w-65 max-w-full px-3 text-body-sm text-text">
        {label}
      </span>
      {detail !== null && (
        <span className="min-w-0 flex-1 px-3 text-caption break-words text-text-secondary">
          {detail}
        </span>
      )}
    </li>
  );
}

/** 완료 조건 두 줄, 완료 요청 창에서는 설명을 뺌 */
export function QaCompletionConditions({
  completion,
  compact = false,
}: {
  completion: Pick<QaCompletion, 'blockers' | 'bugs'>;
  compact?: boolean;
}) {
  const { blockers, bugs } = completion;
  return (
    <ul
      aria-label="완료 조건"
      className="overflow-hidden rounded-control border border-border bg-surface"
    >
      <ConditionRow
        met={blockers.met}
        label={BLOCKER_LABEL}
        detail={compact ? null : blockerDetail(blockers)}
      />
      <ConditionRow
        met={bugs.met}
        label={BUG_LABEL}
        detail={compact ? null : openBugDetail(bugs)}
      />
    </ul>
  );
}
