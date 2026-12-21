import { Inject, Injectable } from '@nestjs/common';
import {
  DEFAULT_DEV_DOC_FILTER,
  DevDocFilter,
  type ProjectParam,
} from '@polaris/schema';
import { RealtimeBus, userPreferenceChanged } from '@/infra/realtime/index.ts';
import { DevDocScope } from '@/modules/dev-doc/dev-doc-scope.ts';

/** 프로젝트마다 하나. user_preference는 팀 밖 테이블이라 key에 프로젝트 id를 넣는다 */
function filterKey(projectId: string): string {
  return `dev_docs.filter:${projectId}`;
}

/** 사이드바 트리 필터 기억(D-8): 사용자 · 프로젝트별. 없거나 모양이 맞지 않으면 기본값 */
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
    const row = await tenant.userPreference.findUnique({
      where: { userId_key: { userId, key: filterKey(project.id) } },
      select: { value: true },
    });
    const saved = DevDocFilter.safeParse(row?.value);
    return saved.success ? saved.data : DEFAULT_DEV_DOC_FILTER;
  }

  async put(
    userId: string,
    params: ProjectParam,
    filter: DevDocFilter,
  ): Promise<DevDocFilter> {
    const { actor, project, tenant } = await this.scope.resolve(userId, params);
    const key = filterKey(project.id);
    await tenant.userPreference.upsert({
      where: { userId_key: { userId, key } },
      create: { userId, key, value: filter },
      update: { value: filter },
    });
    this.events.publish(actor.workspaceId, userPreferenceChanged(userId));
    return filter;
  }
}
