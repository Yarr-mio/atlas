import { lazy, Suspense } from 'react';
import type { CreateBranchDialogProps } from '@/features/dev-docs/components/CreateBranchDialog';
import type { NewDevDocDialogProps } from '@/features/dev-docs/components/NewDevDocDialog';
import type { RepositoriesSectionProps } from '@/features/dev-docs/components/RepositoriesSection';
import type { DevDocsParams } from '@/features/dev-docs/lib/links';

/** 개발 영역에서만 보이는 트리 · 열 때만 쓰는 창 · 설정 카드는 첫 묶음에 넣지 않고 처음 그릴 때 받는다 */
const DevDocsSidebarChunk = lazy(async () => ({
  default: (await import('@/features/dev-docs/components/DevDocsSidebar'))
    .DevDocsSidebar,
}));

const NewDevDocDialogChunk = lazy(async () => ({
  default: (await import('@/features/dev-docs/components/NewDevDocDialog'))
    .NewDevDocDialog,
}));

const CreateBranchDialogChunk = lazy(async () => ({
  default: (await import('@/features/dev-docs/components/CreateBranchDialog'))
    .CreateBranchDialog,
}));

const RepositoriesSectionChunk = lazy(async () => ({
  default: (await import('@/features/dev-docs/components/RepositoriesSection'))
    .RepositoriesSection,
}));

/** 다른 프로젝트로 가면 새 창이다. 만드는 중이던 문서 · 연결은 처음 프로젝트에 남는다 */
export function LazyNewDevDocDialog(props: NewDevDocDialogProps) {
  return (
    <Suspense fallback={null}>
      <NewDevDocDialogChunk
        key={`${props.ws}/${props.projectKey}`}
        {...props}
      />
    </Suspense>
  );
}

/** 닫혀 있으면 묶음도 받지 않는다 */
export function LazyCreateBranchDialog(props: CreateBranchDialogProps) {
  if (!props.open) {
    return null;
  }
  return (
    <Suspense fallback={null}>
      <CreateBranchDialogChunk {...props} />
    </Suspense>
  );
}

export function LazyRepositoriesSection(props: RepositoriesSectionProps) {
  return (
    <Suspense fallback={null}>
      <RepositoriesSectionChunk {...props} />
    </Suspense>
  );
}

export function LazyDevDocsSidebar(props: DevDocsParams) {
  return (
    <Suspense fallback={null}>
      <DevDocsSidebarChunk {...props} />
    </Suspense>
  );
}
