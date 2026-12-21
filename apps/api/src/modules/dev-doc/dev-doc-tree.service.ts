import { Inject, Injectable } from '@nestjs/common';
import type { DevDocTree, ProjectParam } from '@polaris/schema';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';
import {
  BRANCH_INCLUDE,
  DOCUMENT_SELECT,
  toDevBranch,
  toTreeDocs,
} from '@/modules/dev-doc/dev-doc-view.ts';
import {
  liveRepositories,
  toRepository,
} from '@/modules/project/repository.service.ts';

/** 사이드바 `Area=개발` 트리(D04 · D08): 레포 · 브랜치 폴더 · 카테고리 · 문서 */
@Injectable()
export class DevDocTreeService {
  private readonly scope: DevDocScope;

  constructor(@Inject(DevDocScope) scope: DevDocScope) {
    this.scope = scope;
  }

  async tree(userId: string, params: ProjectParam): Promise<DevDocTree> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const [repositories, branches] = await Promise.all([
      liveRepositories(tenant, project.id),
      tenant.devBranch.findMany({
        where: { projectId: project.id },
        include: {
          ...BRANCH_INCLUDE,
          docs: {
            where: { deletedAt: null },
            select: {
              id: true,
              title: true,
              fileName: true,
              category: true,
              properties: true,
              documents: DOCUMENT_SELECT,
            },
          },
        },
        orderBy: [{ name: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);
    return {
      repositories: repositories.map(toRepository),
      branches: branches.map((branch) => ({
        ...toDevBranch(branch),
        docs: toTreeDocs(branch.docs),
      })),
    };
  }
}
