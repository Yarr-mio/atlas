import type {
  ProjectGitHubApp,
  ProjectRepository,
  RepositorySource,
} from '@polaris/schema';
import { RepositoryAppControls } from '@/features/dev-docs/github-app';
import { Badge, Button } from '@/ui';

const SOURCE_LABEL: Record<RepositorySource, string> = {
  manual: '수동 등록',
  github_app: 'App 설치됨',
};

export interface RepositoryRowProps {
  ws: string;
  projectKey: string;
  repository: ProjectRepository;
  /** null이면 서버에 GitHub App 설정이 없다(수동 등록만) */
  app: ProjectGitHubApp | null;
  onEditAlias: () => void;
  onRemove: () => void;
}

/** 레포 한 줄(F09): 별칭 · owner/name · 연결 상태 · 별칭 변경 · 해제 */
export function RepositoryRow({
  ws,
  projectKey,
  repository,
  app,
  onEditAlias,
  onRemove,
}: RepositoryRowProps) {
  return (
    <li className="flex items-center gap-3 py-1.5">
      <Badge tone="outline">{repository.alias}</Badge>
      <span className="min-w-0 flex-1 truncate text-body text-text">
        {repository.fullName}
      </span>
      {app ? (
        <RepositoryAppControls
          ws={ws}
          projectKey={projectKey}
          repository={repository}
          app={app}
        />
      ) : (
        <span className="text-caption text-text-tertiary">
          {SOURCE_LABEL[repository.source]}
        </span>
      )}
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${repository.alias} 별칭 변경`}
        onClick={onEditAlias}
      >
        별칭 변경
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${repository.alias} 연결 해제`}
        onClick={onRemove}
      >
        해제
      </Button>
    </li>
  );
}
