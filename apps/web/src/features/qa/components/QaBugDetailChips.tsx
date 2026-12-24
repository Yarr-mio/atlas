import {
  QaBugLinkKind,
  QaBugStatus,
  type QaBugDetail,
  type QaBugLink,
} from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import {
  QA_BUG_REOPENED,
  QA_BUG_SEVERITY_LABEL,
  QA_BUG_SEVERITY_TONE,
  QA_BUG_STATUS_LABEL,
  QA_BUG_STATUS_TONE,
} from '@/features/qa/lib/bug-labels';
import { qaCaseChipLabel, tcLinkOf } from '@/features/qa/lib/bug-tc-link';
import { Badge } from '@/ui';

function ChipLink({
  ws,
  projectKey,
  link,
}: {
  ws: string;
  projectKey: string;
  link: QaBugLink;
}) {
  if (link.kind === QaBugLinkKind.enum.dev_doc) {
    return (
      <Link
        to="/w/$ws/p/$projectKey/docs/$devDocId"
        params={{ ws, projectKey, devDocId: link.devDocId }}
        className="rounded-full bg-surface-muted px-2 py-0.5 text-caption text-text"
      >
        {link.label}
      </Link>
    );
  }
  if (link.kind === QaBugLinkKind.enum.github_pr) {
    return (
      <a
        href={link.url}
        className="rounded-full bg-surface-muted px-2 py-0.5 text-caption text-text"
      >
        {link.label}
      </a>
    );
  }
  return (
    <span className="rounded-full bg-surface-muted px-2 py-0.5 text-caption text-text">
      {link.label}
    </span>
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
          className="rounded-full bg-surface-muted px-2 py-0.5 text-caption text-text"
        >
          {qaLabel}
        </Link>
      )}
      {item.links
        .filter((link) => link.kind !== QaBugLinkKind.enum.tc)
        .map((link) => (
          <ChipLink key={link.id} ws={ws} projectKey={projectKey} link={link} />
        ))}
    </div>
  );
}
