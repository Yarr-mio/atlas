import {
  STATUS_UPDATE_KIND_LABEL,
  type StatusUpdateItem,
  StatusUpdateKind,
} from '@polaris/schema';
import { KIND_TONE } from '@/features/issues/progress/lib/kinds';
import { relativeTimeLabel } from '@/shared/time';
import { Badge } from '@/ui';

const VIA_AGENT = 'via 에이전트';
const SYSTEM_ACTOR = '시스템';

export interface StatusUpdateEntryProps {
  update: StatusUpdateItem;
  now: Date;
}

/** 인계 내용: 다음 할 일은 본문, 주의점 · 마지막 커밋 · 관련 문서는 아래 줄 */
function HandoffDetails({ update }: { update: StatusUpdateItem }) {
  const lines = [
    update.blockers && `주의점: ${update.blockers}`,
    update.commitSha && `마지막 커밋: ${update.commitSha}`,
    update.links.length > 0 && `관련 문서: ${update.links.join(', ')}`,
  ].filter((line): line is string => typeof line === 'string');
  if (lines.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-col gap-0.5 text-body-sm text-text-secondary">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

/** 타임라인 진행 기록 한 항목(E04): 종류 칩 · 누가 · via · 언제, 요약(인계면 다음 할 일과 세부) */
export function StatusUpdateEntry({ update, now }: StatusUpdateEntryProps) {
  return (
    <article
      aria-label={`${STATUS_UPDATE_KIND_LABEL[update.kind]} 기록`}
      data-status-update-id={update.id}
      className="flex flex-col gap-1"
    >
      <p className="flex flex-wrap items-center gap-2 text-caption text-text-tertiary">
        <Badge tone={KIND_TONE[update.kind]}>
          {STATUS_UPDATE_KIND_LABEL[update.kind]}
        </Badge>
        <span className="font-medium text-text">
          {update.actor?.name ?? SYSTEM_ACTOR}
        </span>
        {update.viaGrantId && <span>{VIA_AGENT}</span>}
        <span aria-hidden>·</span>
        <time dateTime={update.createdAt}>
          {relativeTimeLabel(update.createdAt, now)}
        </time>
      </p>
      <p className="text-body whitespace-pre-wrap text-text">
        {update.summary}
      </p>
      {update.kind === StatusUpdateKind.enum.handoff && (
        <HandoffDetails update={update} />
      )}
    </article>
  );
}
