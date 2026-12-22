import {
  DEV_DOC_CATEGORY_LABEL,
  DevBranchStatus,
  type DevDocTreeDoc,
} from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { ChevronRight, FileText } from 'lucide-react';
import { BranchFolderMenu } from '@/features/dev-docs/branch-menu';
import { GitHubMark } from '@/features/dev-docs/components/GitHubMark';
import { devDocLink, type DevDocsParams } from '@/features/dev-docs/lib/links';
import { NO_REPOSITORY_LABEL } from '@/features/dev-docs/lib/path';
import type {
  TreeBranch,
  TreeRepositoryGroup,
} from '@/features/dev-docs/lib/tree';
import {
  TREE_DOC_CLASS as DOC_CLASS,
  TREE_HEAD_CLASS as HEAD_CLASS,
  TREE_INDENT as INDENT,
  TREE_ROW_CLASS as ROW_CLASS,
} from '@/features/dev-docs/lib/tree-classes';
import { Avatar, Badge, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const MAX_AVATARS = 2;
const HAS_VERSION = '●';
const NO_VERSION = '○';

function versionMark(has: boolean): string {
  return has ? HAS_VERSION : NO_VERSION;
}

function DocRow({
  params,
  doc,
}: {
  params: DevDocsParams;
  doc: DevDocTreeDoc;
}) {
  return (
    <Link {...devDocLink(params, doc.id)} className={cx(DOC_CLASS, INDENT.doc)}>
      <FileText aria-hidden />
      <span className="min-w-0 flex-1 truncate">{doc.fileName}</span>
      <span
        aria-hidden
        title="사람용 · AI용"
        className="text-caption text-text-tertiary"
      >
        {versionMark(doc.hasHuman)}
        {versionMark(doc.hasAgent)}
      </span>
    </Link>
  );
}

/** 폴더 접기 상태와 바꾸기. 열린 문서가 든 폴더는 접혀 있어도 펼쳐 보인다 */
export interface FolderExpansion {
  isExpanded: (branchId: string) => boolean;
  toggle: (branchId: string) => void;
}

interface BranchRowsProps {
  params: DevDocsParams;
  item: TreeBranch;
  expansion: FolderExpansion;
}

/** 폴더 줄(▸ 브랜치 이름 · 보관 · 담당 · 메뉴) → 카테고리(문서 수) → 문서 */
function BranchRows({ params, item, expansion }: BranchRowsProps) {
  const { branch, categories } = item;
  const expanded = expansion.isExpanded(branch.id);
  return (
    <li>
      <div className={cx(ROW_CLASS, INDENT.folder, 'pr-1')}>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => expansion.toggle(branch.id)}
          className={cx(
            FOCUS_RING,
            'flex min-w-0 flex-1 items-center gap-1.5 rounded-control text-left',
          )}
        >
          <ChevronRight
            aria-hidden
            className={cx('transition-transform', expanded && 'rotate-90')}
          />
          <span className="min-w-0 flex-1 truncate">{branch.name}</span>
        </button>
        {branch.status === DevBranchStatus.enum.archived && (
          <span className="text-caption text-text-tertiary">보관</span>
        )}
        <span className="flex -space-x-1">
          {branch.assignees.slice(0, MAX_AVATARS).map(({ userId, name }) => (
            <Avatar key={userId} name={name} size={20} title={name} />
          ))}
        </span>
        <BranchFolderMenu
          ws={params.ws}
          projectKey={params.projectKey}
          branch={branch}
        />
      </div>
      {expanded &&
        categories.map(({ category, docs }) => (
          <div key={category}>
            <p className={cx(HEAD_CLASS, INDENT.category, 'pr-3')}>
              <span className="flex-1">{DEV_DOC_CATEGORY_LABEL[category]}</span>
              <span aria-label={`문서 ${docs.length}개`}>{docs.length}</span>
            </p>
            {docs.map((doc) => (
              <DocRow key={doc.id} params={params} doc={doc} />
            ))}
          </div>
        ))}
    </li>
  );
}

export interface RepositoryGroupProps {
  params: DevDocsParams;
  group: TreeRepositoryGroup;
  split: boolean;
  expansion: FolderExpansion;
}

/** 레포 머리(2개 이상일 때만: GitHub · 별칭 · owner/name) → 브랜치 폴더 */
export function RepositoryGroup({
  params,
  group,
  split,
  expansion,
}: RepositoryGroupProps) {
  const { repository, branches } = group;
  return (
    <section className="flex flex-col">
      {split && (
        <h4 className={cx(HEAD_CLASS, '[&_svg]:text-icon')}>
          <GitHubMark />
          <Badge tone="outline">
            {repository?.alias ?? NO_REPOSITORY_LABEL}
          </Badge>
          {repository && (
            <span className="min-w-0 truncate font-normal">
              {repository.fullName}
            </span>
          )}
        </h4>
      )}
      <ul className="flex flex-col">
        {branches.map((item) => (
          <BranchRows
            key={item.branch.id}
            params={params}
            item={item}
            expansion={expansion}
          />
        ))}
      </ul>
    </section>
  );
}
