import type { DevDocFilter, DevDocTree } from '@polaris/schema';
import { Link, useParams } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import {
  CommonDocsSection,
  visibleCommonDocs,
} from '@/features/dev-docs/common';
import {
  type FolderExpansion,
  RepositoryGroup,
} from '@/features/dev-docs/components/BranchFolderRows';
import { LazyCreateBranchDialog } from '@/features/dev-docs/components/LazyPanels';
import {
  DevDocFilterBar,
  filterDevDocTree,
  toggled,
  useDevDocFilter,
  useMyUserId,
} from '@/features/dev-docs/filters';
import { useDevDocTree } from '@/features/dev-docs/hooks/use-dev-docs';
import {
  type DevDocsParams,
  newDevDocLink,
} from '@/features/dev-docs/lib/links';
import { NO_REPOSITORY_LABEL } from '@/features/dev-docs/lib/path';
import { devDocTreeView } from '@/features/dev-docs/lib/tree';
import {
  TREE_ACTION_CLASS as ACTION_CLASS,
  TREE_HEAD_CLASS as HEAD_CLASS,
} from '@/features/dev-docs/lib/tree-classes';
import { IconButton } from '@/ui';

const NEW_BRANCH_LABEL = '새 브랜치 폴더';

/** 지금 주소의 개발 문서가 든 폴더 */
function useOpenBranchId(tree: DevDocTree | undefined): string | null {
  const { devDocId } = useParams({ strict: false });
  if (!tree || devDocId === undefined) {
    return null;
  }
  return (
    tree.branches.find(({ docs }) => docs.some(({ id }) => id === devDocId))
      ?.id ?? null
  );
}

/** 접은 폴더는 사용자 설정(트리 필터와 같은 행)에 기억한다. 열린 문서의 폴더는 늘 펼친다 */
function folderExpansion(
  filter: DevDocFilter,
  openBranchId: string | null,
  setFilter: (next: DevDocFilter) => void,
): FolderExpansion {
  const isExpanded = (branchId: string) =>
    branchId === openBranchId || !filter.collapsedBranchIds.includes(branchId);
  return {
    isExpanded,
    toggle: (branchId) =>
      setFilter({
        ...filter,
        collapsedBranchIds: toggled(filter.collapsedBranchIds, branchId),
      }),
  };
}

function BranchFoldersHead({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="mt-2 flex items-center justify-between pr-1">
      <h3 className={HEAD_CLASS}>브랜치 폴더</h3>
      <IconButton
        label={NEW_BRANCH_LABEL}
        icon={<Plus />}
        variant="ghost"
        size="sm"
        onClick={onCreate}
      />
    </div>
  );
}

/**
 * 사이드바 `Area=개발`(D04 · D9): 필터 칩 → 공통 문서(고정 4종 → 자유 문서) → "브랜치 폴더" →
 * 레포 머리(2개 이상일 때만) → ▸ 브랜치 폴더 → 카테고리(문서 수) → 문서(사람용 · AI용 ●/○) → `＋ 새 문서`
 */
export function DevDocsSidebar(params: DevDocsParams) {
  const { data: tree } = useDevDocTree(params.ws, params.projectKey);
  const [creatingBranch, setCreatingBranch] = useState(false);
  const { filter, setFilter } = useDevDocFilter(params.ws, params.projectKey);
  const meId = useMyUserId();
  const expansion = folderExpansion(filter, useOpenBranchId(tree), setFilter);
  const view = tree
    ? devDocTreeView(filterDevDocTree(tree, { filter, meId }), filter)
    : undefined;
  return (
    <>
      <DevDocFilterBar
        filter={filter}
        onChange={setFilter}
        repositories={tree?.repositories ?? []}
      />
      <CommonDocsSection
        params={params}
        docs={visibleCommonDocs(tree?.common ?? [], { filter, meId })}
      />
      <section aria-label="브랜치 폴더" className="flex flex-col">
        <BranchFoldersHead onCreate={() => setCreatingBranch(true)} />
        {view?.groups.map((group) => (
          <RepositoryGroup
            key={group.repository?.id ?? NO_REPOSITORY_LABEL}
            params={params}
            group={group}
            split={view.split}
            expansion={expansion}
          />
        ))}
      </section>
      <Link {...newDevDocLink(params)} className={ACTION_CLASS}>
        <Plus aria-hidden />
        <span className="min-w-0 flex-1 truncate">새 문서</span>
      </Link>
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
