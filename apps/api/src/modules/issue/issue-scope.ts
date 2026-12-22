import { Inject, Injectable } from '@nestjs/common';
import type { Action } from '@polaris/policy';
import type { ProjectParam } from '@polaris/schema';
import { Database, type TenantClient } from '@/infra/prisma/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

export interface IssueContext {
  actor: WorkspaceActor;
  project: { id: string; key: string };
  tenant: TenantClient;
}

/** 요청 경로의 팀 · 프로젝트를 확정한다. action을 주면 역할 권한도 본다(다른 팀은 404) */
@Injectable()
export class IssueScope {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
  }

  async resolve(
    userId: string,
    { ws, projectKey }: ProjectParam,
    action?: Action,
  ): Promise<IssueContext> {
    const actor = action
      ? await this.access.authorize(ws, userId, action)
      : await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    return { actor, project, tenant: this.db.tenant(actor.workspaceId) };
  }
}
