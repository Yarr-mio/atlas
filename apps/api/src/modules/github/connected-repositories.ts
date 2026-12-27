import { repositoryFullName } from '@polaris/schema';
import { RepositorySource, type TenantClient } from '@/infra/prisma/index.ts';

/** GitHub App으로 이은, 살아 있는 레포 */
export interface ConnectedRepository {
  installationId: bigint;
  githubRepositoryId: bigint;
  /** 이은 뒤 열린 PR을 다 읽었다. false면 우리가 모르는 PR이 있을 수 있다 */
  openPullsRead: boolean;
}

/** 이 프로젝트에서 GitHub App으로 이은 레포: `owner/name` → GitHub id. 수동 등록 레포는 없다 */
export async function connectedRepositories(
  tenant: Pick<TenantClient, 'projectRepository'>,
  projectId: string,
): Promise<ReadonlyMap<string, ConnectedRepository>> {
  const rows = await tenant.projectRepository.findMany({
    where: { projectId, deletedAt: null, source: RepositorySource.github_app },
    select: {
      owner: true,
      name: true,
      installationId: true,
      githubRepositoryId: true,
      openPullsReadAt: true,
    },
  });
  return new Map(
    rows.flatMap(({ owner, name, openPullsReadAt, ...ids }) => {
      const { installationId, githubRepositoryId } = ids;
      return installationId === null || githubRepositoryId === null
        ? []
        : [
            [
              repositoryFullName(owner, name),
              {
                installationId,
                githubRepositoryId,
                openPullsRead: openPullsReadAt !== null,
              },
            ] as const,
          ];
    }),
  );
}
