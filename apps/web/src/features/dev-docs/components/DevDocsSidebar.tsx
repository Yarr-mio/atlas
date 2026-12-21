import {
  DEV_DOC_CATEGORY_LABEL,
  DevBranchStatus,
  type DevDocTreeDoc,
} from '@polaris/schema';
import { Link } from '@tanstack/react-router';
import { FileText, Folder, FolderGit2, FolderPlus, Plus } from 'lucide-react';
import { useState } from 'react';
import {
  CommonDocsSection,
  visibleCommonDocs,
} from '@/features/dev-docs/common';
import { BranchFolderMenu } from '@/features/dev-docs/branch-menu';
import { LazyCreateBranchDialog } from '@/features/dev-docs/components/LazyPanels';
import {
  DevDocFilterBar,
  filterDevDocTree,
  useDevDocFilter,
  useMyUserId,
} from '@/features/dev-docs/filters';
import { useDevDocTree } from '@/features/dev-docs/hooks/use-dev-docs';
import {
  devDocLink,
  type DevDocsParams,
  newDevDocLink,
} from '@/features/dev-docs/lib/links';
import { NO_REPOSITORY_LABEL } from '@/features/dev-docs/lib/path';
import {
  devDocTreeView,
  type TreeBranch,
  type TreeRepositoryGroup,
} from '@/features/dev-docs/lib/tree';
import {
  TREE_ACTION_CLASS as ACTION_CLASS,
  TREE_DOC_CLASS as DOC_CLASS,
  TREE_HEAD_CLASS as HEAD_CLASS,
  TREE_INDENT as INDENT,
  TREE_ROW_CLASS as ROW_CLASS,
} from '@/features/dev-docs/lib/tree-classes';
import { Avatar, cx } from '@/ui';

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

function BranchRows({
  params,
  item,
}: {
  params: DevDocsParams;
  item: TreeBranch;
}) {
  const { branch, categories } = item;
  return (
    <li>
      <div className={cx(ROW_CLASS, INDENT.folder)} title={branch.name}>
        <Folder aria-hidden />
        <span className="min-w-0 flex-1 truncate">{branch.slug}</span>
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
      {categories.map(({ category, docs }) => (
        <div key={category}>
          <p className={cx(HEAD_CLASS, INDENT.category)}>
            {DEV_DOC_CATEGORY_LABEL[category]}
          </p>
          {docs.map((doc) => (
            <DocRow key={doc.id} params={params} doc={doc} />
          ))}
        </div>
      ))}
    </li>
  );
}

function RepositoryGroup({
  params,
  group,
  split,
}: {
  params: DevDocsParams;
  group: TreeRepositoryGroup;
  split: boolean;
}) {
  const { repository, branches } = group;
  return (
    <section className="flex flex-col">
      {split && (
        <h3 className={HEAD_CLASS}>
          <FolderGit2 aria-hidden />
          <span>{repository?.alias ?? NO_REPOSITORY_LABEL}</span>
          {repository && (
            <span className="min-w-0 truncate font-normal">
              {repository.fullName}
            </span>
          )}
        </h3>
      )}
      <ul className="flex flex-col">
        {branches.map((item) => (
          <BranchRows key={item.branch.id} params={params} item={item} />
        ))}
      </ul>
    </section>
  );
}

/**
 * 사이드바 `Area=개발`(D04 · D08): 새 문서 · 새 브랜치 폴더 → 공통 문서(고정 4종 → 자유 문서) →
 * 레포 머리(2개 이상일 때만) → 브랜치 폴더 → 카테고리 → 문서(사람용 · AI용 ●/○)
 */
export function DevDocsSidebar(params: DevDocsParams) {
  const { data: tree } = useDevDocTree(params.ws, params.projectKey);
  const [creatingBranch, setCreatingBranch] = useState(false);
  const { filter, setFilter } = useDevDocFilter(params.ws, params.projectKey);
  const meId = useMyUserId();
  const view = tree
    ? devDocTreeView(filterDevDocTree(tree, { filter, meId }), filter)
    : undefined;
  return (
    <>
      <Link {...newDevDocLink(params)} className={ACTION_CLASS}>
        <Plus aria-hidden />
        <span className="min-w-0 flex-1 truncate">새 문서</span>
      </Link>
      <button
        type="button"
        className={ACTION_CLASS}
        onClick={() => setCreatingBranch(true)}
      >
        <FolderPlus aria-hidden />
        <span className="min-w-0 flex-1 truncate">새 브랜치 폴더</span>
      </button>
      <DevDocFilterBar
        filter={filter}
        onChange={setFilter}
        repositories={tree?.repositories ?? []}
      />
      <CommonDocsSection
        params={params}
        docs={visibleCommonDocs(tree?.common ?? [], { filter, meId })}
      />
      {view?.groups.map((group) => (
        <RepositoryGroup
          key={group.repository?.id ?? NO_REPOSITORY_LABEL}
          params={params}
          group={group}
          split={view.split}
        />
      ))}
      <LazyCreateBranchDialog
        ws={params.ws}
        projectKey={params.projectKey}
        repositories={tree?.repositories ?? []}
        open={creatingBranch}
        onClose={() => setCreatingBranch(false)}
      />
    </>
  );
}
