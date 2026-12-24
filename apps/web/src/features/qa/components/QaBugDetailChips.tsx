import {
  QaBugKind,
  QaBugLinkKind,
  QaBugStatus,
  type QaBugDetail,
  type QaBugLink,
} from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import {
  BUG_CHIP_LINK_CLASS,
  QaBugLinkChip,
} from '@/features/qa/components/QaBugLinkChip';
import {
  QA_BUG_REOPENED,
  QA_BUG_SEVERITY_LABEL,
  QA_BUG_SEVERITY_TONE,
  QA_BUG_STATUS_LABEL,
  QA_BUG_STATUS_TONE,
} from '@/features/qa/lib/bug-labels';
import { qaCaseChipLabel, tcLinkOf } from '@/features/qa/lib/bug-tc-link';
import { Badge } from '@/ui';

/** TC는 QA 건 칩에, 장애의 개발 문서는 후속 절차에 표시 */
function shownInHead(item: QaBugDetail, link: QaBugLink): boolean {
  return (
    link.kind !== QaBugLinkKind.enum.tc &&
    !(
      item.kind === QaBugKind.enum.incident &&
      link.kind === QaBugLinkKind.enum.dev_doc
    )
  );
}

export function QaBugDetailChips({
  item,
  ws,
  projectKey,
}: {
  item: QaBugDetail;
  ws: string;
  projectKey: string;
}) {
  const tc = tcLinkOf(item);
  const qaLabel = qaCaseChipLabel(item);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {item.severity && (
        <Badge tone={QA_BUG_SEVERITY_TONE[item.severity]}>
          {QA_BUG_SEVERITY_LABEL[item.severity]}
        </Badge>
      )}
      <Badge tone={QA_BUG_STATUS_TONE[item.status]}>
        {QA_BUG_STATUS_LABEL[item.status]}
      </Badge>
      {item.reopened && item.status === QaBugStatus.enum.awaiting_fix && (
        <Badge tone="danger">{QA_BUG_REOPENED}</Badge>
      )}
      {item.qaCaseKey && qaLabel && (
        <Link
          to="/w/$ws/p/$projectKey/qa/$qaKey"
          params={{ ws, projectKey, qaKey: item.qaCaseKey }}
          search={tc ? { sheet: tc.sheetId, row: tc.rowId } : {}}
          className={BUG_CHIP_LINK_CLASS}
        >
          {qaLabel}
        </Link>
      )}
      {item.links
        .filter((link) => shownInHead(item, link))
        .map((link) => (
          <QaBugLinkChip
            key={link.id}
            ws={ws}
            projectKey={projectKey}
            link={link}
          />
        ))}
    </div>
  );
}
