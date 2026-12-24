import type { DevBranchRepository } from '@polaris/schema';

const NO_REPOSITORY = '레포 없음';

/** `별칭 · owner/name`, 없으면 "레포 없음" */
export function repositoryLabel(
  repository: Pick<DevBranchRepository, 'alias' | 'fullName'> | null,
): string {
  return repository
    ? `${repository.alias} · ${repository.fullName}`
    : NO_REPOSITORY;
}

/** 지금 레포 말고 고를 레포가 있는지 */
export function canMoveBranch(
  repositories: readonly Pick<DevBranchRepository, 'id'>[],
  current: Pick<DevBranchRepository, 'id'> | null,
): boolean {
  return repositories.some(({ id }) => id !== current?.id);
}
