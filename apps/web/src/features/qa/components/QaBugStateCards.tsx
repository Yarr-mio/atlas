import {
  QA_BUG_REPRO_REASON_LABEL,
  QaBugKind,
  QaBugStatus,
  type QaBugActivity,
  type QaBugDetail,
} from '@polaris/schema';
import {
  QaBugRecordCard,
  QaBugRecordLine,
} from '@/features/qa/components/QaBugRecordCard';
import { reproRequestOf, urgentRecordOf } from '@/features/qa/lib/bug-record';
import { bugRecentLabel } from '@/features/qa/lib/bug-time';

function recordMeta(record: Pick<QaBugActivity, 'actor' | 'createdAt'>) {
  return `${record.actor.name} · ${bugRecentLabel(record.createdAt)}`;
}

/** 담당 개발자가 요청한 재현 정보, 재현 필요 상태 전용 */
export function QaBugReproCard({ item }: { item: QaBugDetail }) {
  const request = reproRequestOf(item.activities);
  if (item.status !== QaBugStatus.enum.needs_repro || !request) {
    return null;
  }
  return (
    <QaBugRecordCard title="재현 필요" meta={recordMeta(request)}>
      <QaBugRecordLine>
        이유: {QA_BUG_REPRO_REASON_LABEL[request.detail.reason]}
      </QaBugRecordLine>
      <QaBugRecordLine>필요한 것: {request.detail.memo}</QaBugRecordLine>
    </QaBugRecordCard>
  );
}

function rootLine(item: QaBugDetail): string {
  if (item.fixes.length > 0) {
    return '근본 조치: 기록함';
  }
  return item.rootAction
    ? `근본 조치: ${item.rootAction} · 담당 확인 전`
    : '근본 조치: 기록 전';
}

/** 장애의 긴급 조치와 근본 조치 기록 여부 */
export function QaBugUrgentCard({ item }: { item: QaBugDetail }) {
  if (
    item.kind !== QaBugKind.enum.incident ||
    (!item.urgentAction && !item.rootAction)
  ) {
    return null;
  }
  const record = urgentRecordOf(item.activities);
  return (
    <QaBugRecordCard title="긴급 조치" meta={record ? recordMeta(record) : ''}>
      <QaBugRecordLine>조치: {item.urgentAction ?? '기록 전'}</QaBugRecordLine>
      <QaBugRecordLine>{rootLine(item)}</QaBugRecordLine>
    </QaBugRecordCard>
  );
}
