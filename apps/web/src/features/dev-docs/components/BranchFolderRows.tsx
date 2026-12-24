import {
  DEV_DOC_CATEGORY_LABEL,
  DevBranchStatus,
  type DevDocCategory,
  type DevDocTreeDoc,
} from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { ChevronRight, FileText } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { BranchFolderMenu } from '@/features/dev-docs/branch-menu';
import { GitHubMark } from '@/features/dev-docs/components/GitHubMark';
import { devDocLink, type DevDocsParams } from '@/features/dev-docs/lib/links';
import { NO_REPOSITORY_LABEL } from '@/features/dev-docs/lib/path';
import type {
  TreeBranch,
  TreeRepositoryGroup,
} from '@/features/dev-docs/lib/tree';
import type { TreeExpansion } from '@/features/dev-docs/lib/tree-expansion';
import {
  TREE_DOC_CLASS as DOC_CLASS,
  TREE_HEAD_CLASS as HEAD_CLASS,
  TREE_INDENT as INDENT,
  TREE_ROW_CLASS as ROW_CLASS,
} from '@/features/dev-docs/lib/tree-classes';
import { Avatar, Badge, cx } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const MAX_AVATARS = 2;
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
    </Link>
  );
}

/** 폴더 · 카테고리 접기 상태와 바꾸기. 열린 문서의 자리는 접혀 있어도 펼쳐 보인다 */
export interface FolderExpansion extends TreeExpansion {
  /** 주소로 고른 브랜치 폴더 */
  focusedBranchId: string | undefined;
  toggleFolder: (branchId: string) => void;
  toggleCategory: (branchId: string, category: DevDocCategory) => void;
}

/** 폴더 `⋯`: 마우스를 올리거나 키보드 포커스가 있을 때 · 메뉴가 열려 있을 때만, 터치 화면은 늘 보인다 */
const MENU_REVEAL =
  'opacity-0 group-hover/folder:opacity-100 group-focus-within/folder:opacity-100 has-[[aria-expanded=true]]:opacity-100 [@media(hover:none)]:opacity-100';

function Chevron({ expanded }: { expanded: boolean }) {
  return (
    <ChevronRight
      aria-hidden
      className={cx('transition-transform', expanded && 'rotate-90')}
    />
  );
}

function CategoryRows({
  params,
  branchId,
  category,
  docs,
  expansion,
}: {
  params: DevDocsParams;
  branchId: string;
  category: DevDocCategory;
  docs: readonly DevDocTreeDoc[];
  expansion: FolderExpansion;
}) {
  const expanded = expansion.isCategoryExpanded(branchId, category);
  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => expansion.toggleCategory(branchId, category)}
        className={cx(
          FOCUS_RING,
          HEAD_CLASS,
          INDENT.category,
          'w-full rounded-control pr-3 text-left hover:bg-surface-hover',
        )}
      >
        <Chevron expanded={expanded} />
        <span className="flex-1">{DEV_DOC_CATEGORY_LABEL[category]}</span>
        <span aria-label={`문서 ${docs.length}개`}>{docs.length}</span>
      </button>
      {expanded &&
        docs.map((doc) => <DocRow key={doc.id} params={params} doc={doc} />)}
    </div>
  );
}

interface BranchRowsProps {
  params: DevDocsParams;
  item: TreeBranch;
  expansion: FolderExpansion;
}

/** 주소로 고른 폴더를 사이드바에서 보이는 자리로 스크롤 */
function useRevealFolder(focused: boolean) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (focused) {
      ref.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [focused]);
  return ref;
}

/** 폴더 줄(▸ 브랜치 이름 · 보관 · 담당 · 메뉴) → 카테고리(문서 수) → 문서 */
function BranchRows({ params, item, expansion }: BranchRowsProps) {
  const { branch, categories } = item;
  const expanded = expansion.isFolderExpanded(branch.id);
  const focused = expansion.focusedBranchId === branch.id;
  const ref = useRevealFolder(focused);
  return (
    <li ref={ref}>
      <div
        className={cx(
          ROW_CLASS,
          INDENT.folder,
          'group/folder pr-1',
          focused && 'bg-surface-selected font-medium',
        )}
      >
        <button
          type="button"
          aria-expanded={expanded}
          aria-current={focused || undefined}
          onClick={() => expansion.toggleFolder(branch.id)}
          className={cx(
            FOCUS_RING,
            'flex min-w-0 flex-1 items-center gap-1.5 rounded-control text-left',
          )}
        >
          <Chevron expanded={expanded} />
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
        <span className={MENU_REVEAL}>
          <BranchFolderMenu
            ws={params.ws}
            projectKey={params.projectKey}
            branch={branch}
          />
        </span>
      </div>
      {expanded &&
        categories.map(({ category, docs }) => (
          <CategoryRows
            key={category}
            params={params}
            branchId={branch.id}
            category={category}
            docs={docs}
            expansion={expansion}
          />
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
