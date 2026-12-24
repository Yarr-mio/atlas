import {
  QaBugKind,
  qaBugRoundLabel,
  type QaBugDetail,
  type QaBugFix,
} from '@polaris/schema';
import {
  QaBugRecordCard,
  QaBugRecordLine,
} from '@/features/qa/components/QaBugRecordCard';
import {
  QA_BUG_ENV_LABEL,
  QA_BUG_FIX_LABEL,
} from '@/features/qa/lib/bug-labels';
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

/** 회차별 기록 줄, 추가 조치는 개선 제안의 유지만 표시 */
function fixLines(kind: QaBugKind, fix: QaBugFix): string[] {
  const label = QA_BUG_FIX_LABEL[kind];
  const deploy = deployLine(fix);
  const keep = kind === QaBugKind.enum.improvement ? fix.extraAction : null;
  return [
    fix.cause && `원인: ${fix.cause}`,
    `${label.action}: ${fix.action}`,
    keep && `${label.extra}: ${keep}`,
    deploy && `배포: ${deploy}`,
    `2차 테스트 요청: ${fix.verifier.name}`,
    failLine(fix),
  ].filter((line): line is string => Boolean(line));
}

/** 회차별 해결 카드, 개선 제안은 반영 */
export function QaBugFixCards({
  item,
}: {
  item: Pick<QaBugDetail, 'kind' | 'fixes'>;
}) {
  if (item.fixes.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3">
      {item.fixes.map((fix) => (
        <QaBugRecordCard
          key={fix.id}
          title={qaBugRoundLabel(item.kind, fix.round)}
          meta={fixMeta(fix)}
        >
          {fixLines(item.kind, fix).map((line) => (
            <QaBugRecordLine key={line}>{line}</QaBugRecordLine>
          ))}
        </QaBugRecordCard>
      ))}
    </div>
  );
}
