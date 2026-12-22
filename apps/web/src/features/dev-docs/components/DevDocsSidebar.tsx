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
  openDocPlace,
  treeExpansion,
  withCategoryToggled,
} from '@/features/dev-docs/lib/tree-expansion';
import {
  TREE_ACTION_CLASS as ACTION_CLASS,
  TREE_HEAD_CLASS as HEAD_CLASS,
} from '@/features/dev-docs/lib/tree-classes';
import { IconButton } from '@/ui';

const NEW_BRANCH_LABEL = '새 브랜치 폴더';

/** 트리 접기: 지금 주소의 문서 자리는 늘 펼치고, 바꾸면 사용자 설정에 기억한다 */
function useTreeExpansion(
  tree: DevDocTree | undefined,
  filter: DevDocFilter,
  setFilter: (next: DevDocFilter) => void,
): FolderExpansion {
  const { devDocId } = useParams({ strict: false });
  const open = tree ? openDocPlace(tree, devDocId) : null;
  return {
    ...treeExpansion(filter, open),
    toggleFolder: (branchId) =>
      setFilter({
        ...filter,
        collapsedBranchIds: toggled(filter.collapsedBranchIds, branchId),
      }),
    toggleCategory: (branchId, category) =>
      setFilter(withCategoryToggled(filter, branchId, category)),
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
  const expansion = useTreeExpansion(tree, filter, setFilter);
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
