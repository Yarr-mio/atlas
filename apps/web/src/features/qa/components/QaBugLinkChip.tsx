import { QaBugLinkKind, type QaBugLink } from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import {
  devBranchLink,
  devDocLink,
  type DevDocsParams,
} from '@/features/dev-docs';
import { Badge, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const DELETED = '삭제됨';
const CHIP_CLASS = 'rounded-full bg-surface-muted px-2 py-0.5 text-caption';

/** 눌러서 이동하는 칩 */
export const BUG_CHIP_LINK_CLASS = cx(
  FOCUS_RING,
  CHIP_CLASS,
  'text-text hover:bg-surface-hover hover:underline',
);

/** 이동할 곳이 없는 연결, 이름과 삭제 표시만 */
function DeletedChip({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={cx(CHIP_CLASS, 'text-text-tertiary line-through')}>
        {label}
      </span>
      <Badge tone="neutral">{DELETED}</Badge>
    </span>
  );
}

/** 연결 하나의 칩, 기획 항목과 개발 문서와 브랜치 폴더는 앱 안에서, PR은 새 탭에서 열기 */
export function QaBugLinkChip({
  ws,
  projectKey,
  link,
}: DevDocsParams & { link: QaBugLink }) {
  if (link.deleted) {
    return <DeletedChip label={link.label} />;
  }
  if (link.kind === QaBugLinkKind.enum.planning && link.documentKind) {
    return (
      <Link
        to="/w/$ws/p/$projectKey/planning/$kind"
        params={{ ws, projectKey, kind: link.documentKind }}
        search={{ anchor: link.itemKey }}
        className={BUG_CHIP_LINK_CLASS}
      >
        {link.label}
      </Link>
    );
  }
  if (link.kind === QaBugLinkKind.enum.dev_doc) {
    return (
      <Link
        {...devDocLink({ ws, projectKey }, link.devDocId)}
        className={BUG_CHIP_LINK_CLASS}
      >
        {link.label}
      </Link>
    );
  }
  if (link.kind === QaBugLinkKind.enum.branch) {
    return (
      <Link
        {...devBranchLink({ ws, projectKey }, link.devBranchId)}
        className={BUG_CHIP_LINK_CLASS}
      >
        {link.label}
      </Link>
    );
  }
  if (link.kind === QaBugLinkKind.enum.github_pr) {
    return (
      <a
        href={link.url}
        target="_blank"
        rel="noreferrer"
        className={BUG_CHIP_LINK_CLASS}
      >
        {link.label}
      </a>
    );
  }
  return <span className={cx(CHIP_CLASS, 'text-text')}>{link.label}</span>;
}
