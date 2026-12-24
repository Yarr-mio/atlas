import { repositoryFullName } from '@polaris/schema';
import { RepositorySource, type TenantClient } from '@/infra/prisma/index.ts';

/** GitHub App으로 이은, 살아 있는 레포 */
export interface ConnectedRepository {
  installationId: bigint;
  githubRepositoryId: bigint;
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
    },
  });
  return new Map(
    rows.flatMap(({ owner, name, installationId, githubRepositoryId }) =>
      installationId === null || githubRepositoryId === null
        ? []
        : [
            [
              repositoryFullName(owner, name),
              { installationId, githubRepositoryId },
            ] as const,
          ],
    ),
  );
}
