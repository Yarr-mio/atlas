import {
  type ProjectGitHubApp,
  type ProjectRepository,
  RepositorySource,
} from '@polaris/schema';
import { ExternalLink } from 'lucide-react';
import { repositoryApi } from '@/features/dev-docs/api/api';
import { useAction } from '@/shared/use-action';
import { Badge, Button } from '@/ui';

const INSTALLED = 'App 설치됨';
const MANUAL = '수동 등록';

/** 성공하면 화면을 떠나므로 뒤에 할 일이 없다 */
function stay(): void {}

function leaveTo(url: string): void {
  window.location.assign(url);
}

/** 인가 주소를 받아 GitHub로 나간다. 돌아오면 서버가 `?github=<결과>`를 붙여 이 화면을 연다 */
function InstallButton({
  ws,
  projectKey,
  repository,
}: Omit<RepositoryAppControlsProps, 'app'>) {
  const action = useAction(stay);
  return (
    <>
      {action.message && (
        <span role="alert" className="text-caption text-text-danger">
          {action.message}
        </span>
      )}
      <Button
        variant="secondary"
        size="sm"
        aria-label={`${repository.alias} App 설치`}
        disabled={action.busy}
        onClick={() =>
          void action.run(async () => {
            const { url } = await repositoryApi.connectApp(
              ws,
              projectKey,
              repository.id,
            );
            leaveTo(url);
          })
        }
      >
        App 설치
      </Button>
    </>
  );
}

export interface RepositoryAppControlsProps {
  ws: string;
  projectKey: string;
  repository: ProjectRepository;
  app: ProjectGitHubApp;
}

/** F09 레포 한 줄의 GitHub App 칸: 상태 배지와, 수동 등록이면 `App 설치`, 이었으면 GitHub의 `App 설정` */
export function RepositoryAppControls({
  app,
  ...target
}: RepositoryAppControlsProps) {
  const { repository } = target;
  if (repository.source === RepositorySource.enum.manual) {
    return (
      <>
        <Badge tone="neutral">{MANUAL}</Badge>
        <InstallButton {...target} />
      </>
    );
  }
  return (
    <>
      <Badge tone="success" dot>
        {INSTALLED}
      </Badge>
      <a
        href={app.url}
        target="_blank"
        rel="noreferrer"
        aria-label={`${repository.alias} App 설정`}
        className="inline-flex shrink-0 items-center gap-1 text-body-sm text-text-accent hover:underline"
      >
        App 설정
        <ExternalLink aria-hidden className="size-3.5" />
      </a>
    </>
  );
}
