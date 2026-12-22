import { type IssueDetail, IssueLinkKind } from '@polaris/schema';
import { MoreHorizontal } from 'lucide-react';
import { IssueTitleField } from '@/features/issues/detail/components/IssueTitleField';
import { LinkName } from '@/features/issues/detail/components/LinkName';
import type { TextField } from '@/features/issues/detail/hooks/use-text-field';
import { useIssueLinks } from '@/features/issues/detail/hooks/use-issue-links';
import {
  GITHUB_LINK_KINDS,
  ISSUE_STATUS_TONE,
  linksOf,
} from '@/features/issues/detail/lib/issue-display';
import type { IssueTarget } from '@/features/issues/lib/links';
import { ClaimBar } from '@/features/issues/progress';
import { Badge, IconButton, Menu, MenuItem } from '@/ui';

const MENU_LABEL = '이슈 메뉴';

export interface IssueHeaderProps {
  target: IssueTarget;
  issue: IssueDetail;
  title: TextField;
  busy: boolean;
  onTrash: () => void;
}

/** 상태 · blocked 배지와 오른쪽 점유 줄(`인계…`) */
function IssueStateRow({
  target,
  issue,
}: {
  target: IssueTarget;
  issue: IssueDetail;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge tone={ISSUE_STATUS_TONE[issue.status]} dot>
        {issue.status}
      </Badge>
      {issue.blocked && (
        <Badge tone="danger" title={issue.blockedReason ?? undefined}>
          blocked
        </Badge>
      )}
      <span className="ml-auto">
        <ClaimBar target={target} claim={issue.claim} />
      </span>
    </div>
  );
}

/** E04 머리: 키 · 제목(그 자리에서 고치기) · 상태 · 점유 줄과 `인계…` · `⋯`(휴지통), 그 아래 브랜치 폴더 · PR 줄 */
export function IssueHeader({
  target,
  issue,
  title,
  busy,
  onTrash,
}: IssueHeaderProps) {
  const links = useIssueLinks(target).data?.items ?? [];
  const shown = [
    ...linksOf(links, IssueLinkKind.enum.branch),
    ...linksOf(links, ...GITHUB_LINK_KINDS),
  ];
  return (
    <header className="flex flex-col gap-2 border-b border-border-subtle pb-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-caption text-text-tertiary">{issue.key}</p>
        <Menu
          label={MENU_LABEL}
          trigger={(trigger) => (
            <IconButton
              {...trigger}
              variant="ghost"
              size="sm"
              label={MENU_LABEL}
              icon={<MoreHorizontal />}
            />
          )}
        >
          <MenuItem tone="danger" onSelect={onTrash}>
            휴지통으로 옮기기
          </MenuItem>
        </Menu>
      </div>
      <IssueTitleField title={issue.title} field={title} busy={busy} />
      <IssueStateRow target={target} issue={issue} />
      {shown.length > 0 && (
        <ul
          aria-label="브랜치 · PR"
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm"
        >
          {shown.map((link) => (
            <li key={link.id} className="min-w-0">
              <LinkName target={target} link={link} />
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
