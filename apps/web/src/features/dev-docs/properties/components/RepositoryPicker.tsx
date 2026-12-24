import type { DevDocProperties, ProjectRepository } from '@polaris/schema';
import { ChevronDown } from 'lucide-react';
import { useRepositories } from '@/features/dev-docs/hooks/use-dev-docs';
import { useMoveBranch } from '@/features/dev-docs/properties/hooks/use-move-branch';
import {
  canMoveBranch,
  repositoryLabel,
} from '@/features/dev-docs/properties/lib/branch-repository';
import { REPOSITORY_LABEL } from '@/features/dev-docs/properties/lib/system-rows';
import { errorMessage } from '@/shared/api-client';
import { cx, Menu, MenuItem } from '@/ui';
import { FOCUS_RING } from '@/ui/focus';

const FOLDER_NOTE = '이 브랜치 폴더의 문서가 모두 함께 바뀝니다';
const MOVE_FAILED = '레포를 바꾸지 못했습니다.';

type Current = DevDocProperties['repository'];

/** 지금 레포 + ▾를 누르면 고르기 메뉴. 지금 레포를 다시 고르면 아무 일도 없다 */
function RepositoryMenu({
  repositories,
  current,
  onPick,
}: {
  repositories: readonly ProjectRepository[];
  current: Current;
  onPick: (repositoryId: string) => void;
}) {
  const label = repositoryLabel(current);
  return (
    <Menu
      label={REPOSITORY_LABEL}
      className="whitespace-nowrap"
      trigger={(trigger) => (
        <button
          type="button"
          aria-label={`${REPOSITORY_LABEL} ${label}`}
          title={label}
          {...trigger}
          className={cx(
            FOCUS_RING,
            'flex max-w-full items-center gap-1 rounded-sm text-left text-icon [&>svg]:size-3.5 [&>svg]:shrink-0',
          )}
        >
          <span className="min-w-0 truncate text-text">{label}</span>
          <ChevronDown aria-hidden />
        </button>
      )}
    >
      {repositories.map((repository) => (
        <MenuItem
          key={repository.id}
          selected={repository.id === current?.id}
          onSelect={() => {
            if (repository.id !== current?.id) {
              onPick(repository.id);
            }
          }}
        >
          {repositoryLabel(repository)}
        </MenuItem>
      ))}
      <p className="px-2 py-1 text-caption text-text-tertiary">{FOLDER_NOTE}</p>
    </Menu>
  );
}

export interface RepositoryPickerProps {
  ws: string;
  projectKey: string;
  branchId: string;
  current: Current;
}

/** 시스템 속성 `레포` 값(D-7): 브랜치 폴더의 레포를 고른다. 바꿀 곳이 없으면 글자만, 실패하면 이유를 아래에 보인다 */
export function RepositoryPicker({
  ws,
  projectKey,
  branchId,
  current,
}: RepositoryPickerProps) {
  const repositories = useRepositories(ws, projectKey).data?.items ?? [];
  const move = useMoveBranch({ ws, projectKey, branchId });
  if (!canMoveBranch(repositories, current)) {
    const label = repositoryLabel(current);
    return (
      <span className="block truncate" title={label}>
        {label}
      </span>
    );
  }
  return (
    <>
      <RepositoryMenu
        repositories={repositories}
        current={current}
        onPick={(repositoryId) => move.mutate(repositoryId)}
      />
      {move.error && (
        <p role="alert" className="text-caption text-text-danger">
          {errorMessage(move.error, MOVE_FAILED)}
        </p>
      )}
    </>
  );
}
