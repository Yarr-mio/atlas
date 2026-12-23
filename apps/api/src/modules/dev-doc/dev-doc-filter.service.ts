import { Inject, Injectable } from '@nestjs/common';
import {
  applyDevDocFilterChange,
  collapsedCategoryKey,
  type DevDocFilter,
  type ProjectParam,
  readDevDocFilter,
  type UpdateDevDocFilterInput,
} from '@polaris/schema';
import { lockUser, type TenantClient } from '@/infra/prisma/index.ts';
import { RealtimeBus, userPreferenceChanged } from '@/infra/realtime/index.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';

/** 프로젝트마다 하나. user_preference는 팀 밖 테이블이라 key에 프로젝트 id를 넣는다 */
function filterKey(projectId: string): string {
  return `dev_docs.filter:${projectId}`;
}

async function readFilter(
  client: Pick<TenantClient, 'userPreference'>,
  userId: string,
  key: string,
): Promise<DevDocFilter> {
  const row = await client.userPreference.findUnique({
    where: { userId_key: { userId, key } },
    select: { value: true },
  });
  return readDevDocFilter(row?.value);
}

/** 이 프로젝트에 없는 폴더와 문서가 없어 트리에 안 보이는 카테고리의 접힘 기록을 뺀다 */
async function withoutGoneFolds(
  client: Pick<TenantClient, 'devBranch' | 'devDoc'>,
  projectId: string,
  filter: DevDocFilter,
): Promise<DevDocFilter> {
  const branches = await client.devBranch.findMany({
    where: { projectId, id: { in: filter.collapsedBranchIds } },
    select: { id: true },
  });
  const docs = await client.devDoc.findMany({
    where: {
      projectId,
      deletedAt: null,
      branchId: {
        in: filter.collapsedCategories.map(({ branchId }) => branchId),
      },
    },
    select: { branchId: true, category: true },
    distinct: ['branchId', 'category'],
  });
  const branchIds = new Set(branches.map(({ id }) => id));
  const categories = new Set(
    docs.flatMap(({ branchId, category }) =>
      branchId === null || category === null
        ? []
        : [collapsedCategoryKey({ branchId, category })],
    ),
  );
  return {
    ...filter,
    collapsedBranchIds: filter.collapsedBranchIds.filter((id) =>
      branchIds.has(id),
    ),
    collapsedCategories: filter.collapsedCategories.filter((item) =>
      categories.has(collapsedCategoryKey(item)),
    ),
  };
}

/** 사이드바 트리 필터 기억(D-8): 사용자 · 프로젝트별. 옛 한 개짜리 설정도 읽고, 없거나 모양이 맞지 않으면 기본값 */
@Injectable()
export class DevDocFilterService {
  private readonly scope: DevDocScope;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.scope = scope;
    this.events = events;
  }

  async get(userId: string, params: ProjectParam): Promise<DevDocFilter> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    return readFilter(tenant, userId, filterKey(project.id));
  }

  /** 준 것만 바꾼다. 아직 행이 없을 수도 있어 사용자 행을 잠가 동시 저장을 차례로 세운다 */
  async update(
    userId: string,
    params: ProjectParam,
    change: UpdateDevDocFilterInput,
  ): Promise<DevDocFilter> {
    const { actor, project, tenant } = await this.scope.resolve(userId, params);
    const key = filterKey(project.id);
    const saved = await tenant.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const current = await readFilter(tx, userId, key);
      const value = await withoutGoneFolds(
        tx,
        project.id,
        applyDevDocFilterChange(current, change),
      );
      await tx.userPreference.upsert({
        where: { userId_key: { userId, key } },
        create: { userId, key, value },
        update: { value },
      });
      return value;
    });
    this.events.publish(actor.workspaceId, userPreferenceChanged(userId));
    return saved;
  }
}
