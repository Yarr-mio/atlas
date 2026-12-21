import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  AuditAction,
  type CreateRepositoryInput,
  ErrorCode,
  type ProjectParam,
  type ProjectRepository,
  type RepositoryParam,
  type RepositorySource,
  repositoryFullName,
  splitRepositoryFullName,
  SseOp,
  type UpdateRepositoryInput,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import {
  Database,
  isUniqueViolation,
  type TenantClient,
} from '@/infra/prisma/index.ts';
import {
  auditLogAdded,
  projectRepositoryChanged,
  RealtimeBus,
} from '@/infra/realtime/index.ts';
import { ProjectService } from '@/modules/project/project.service.ts';
import { AuditTarget, recordAudit } from '@/modules/workspace/audit.service.ts';
import {
  WorkspaceAccess,
  type WorkspaceActor,
} from '@/modules/workspace/workspace-access.service.ts';

const REPOSITORY_NOT_FOUND = '레포를 찾을 수 없습니다.';
const REPOSITORY_TAKEN = '이미 이 프로젝트에 연결한 레포입니다.';
const ALIAS_TAKEN = '이 프로젝트에서 이미 쓰는 별칭입니다.';

export interface RepositoryRow {
  id: string;
  owner: string;
  name: string;
  alias: string;
  source: RepositorySource;
  createdAt: Date;
}

type RepositoryTx = Pick<TenantClient, 'projectRepository' | 'auditLog'>;

interface RepositoryChange {
  actor: WorkspaceActor;
  projectId: string;
  projectKey: string;
  row: RepositoryRow;
  action: AuditAction;
  op: SseOp;
  metadata?: Record<string, string>;
}

export function toRepository(row: RepositoryRow): ProjectRepository {
  return {
    id: row.id,
    owner: row.owner,
    name: row.name,
    fullName: repositoryFullName(row.owner, row.name),
    alias: row.alias,
    source: row.source,
    createdAt: row.createdAt.toISOString(),
  };
}

/** 살아 있는(해제하지 않은) 레포, 등록 순. 개발 문서 트리 · 브랜치 폴더도 읽는다 */
export function liveRepositories(
  tenant: Pick<TenantClient, 'projectRepository'>,
  projectId: string,
): Promise<RepositoryRow[]> {
  return tenant.projectRepository.findMany({
    where: { projectId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
  });
}

function repositoryTaken(): AppError {
  return new AppError(
    ErrorCode.RepositoryTaken,
    HttpStatus.CONFLICT,
    REPOSITORY_TAKEN,
  );
}

function aliasTaken(): AppError {
  return new AppError(
    ErrorCode.RepositoryAliasTaken,
    HttpStatus.CONFLICT,
    ALIAS_TAKEN,
  );
}

/**
 * 프로젝트 레포 수동 등록(D-13 · F09 · D10): 목록 · 추가 · 별칭 변경 · 해제.
 * 바꾸면 감사 로그에 남긴다. 해제는 deleted_at이고 그 레포의 브랜치 폴더는 "레포 없음"으로 보인다(문서는 남음)
 */
@Injectable()
export class RepositoryService {
  private readonly db: Database;
  private readonly access: WorkspaceAccess;
  private readonly projects: ProjectService;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(Database) db: Database,
    @Inject(WorkspaceAccess) access: WorkspaceAccess,
    @Inject(ProjectService) projects: ProjectService,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.db = db;
    this.access = access;
    this.projects = projects;
    this.events = events;
  }

  async list(
    userId: string,
    { ws, projectKey }: ProjectParam,
  ): Promise<ProjectRepository[]> {
    const actor = await this.access.actorFor(ws, userId);
    const project = await this.projects.find(actor, projectKey);
    return (await liveRepositories(this.tenant(actor), project.id)).map(
      toRepository,
    );
  }

  async create(
    userId: string,
    { ws, projectKey }: ProjectParam,
    input: CreateRepositoryInput,
  ): Promise<ProjectRepository> {
    const actor = await this.access.authorize(ws, userId, 'project.manage');
    const project = await this.projects.find(actor, projectKey);
    const { owner, name } = splitRepositoryFullName(input.fullName);
    const tenant = this.tenant(actor);
    const row = await this.write(tenant, project.id, input.alias, (tx) =>
      this.insert(tx, {
        actor,
        projectId: project.id,
        projectKey: project.key,
        owner,
        name,
        alias: input.alias,
      }),
    );
    return toRepository(row);
  }

  async update(
    userId: string,
    { repositoryId, ...params }: RepositoryParam,
    input: UpdateRepositoryInput,
  ): Promise<ProjectRepository> {
    const actor = await this.access.authorize(
      params.ws,
      userId,
      'project.manage',
    );
    const project = await this.projects.find(actor, params.projectKey);
    const tenant = this.tenant(actor);
    const current = await this.findLive(tenant, project.id, repositoryId);
    if (current.alias === input.alias) {
      return toRepository(current);
    }
    const row = await this.write(
      tenant,
      project.id,
      input.alias,
      async (tx) => {
        const updated = await tx.projectRepository.update({
          where: { id: current.id },
          data: { alias: input.alias },
        });
        return {
          actor,
          projectId: project.id,
          projectKey: project.key,
          row: updated,
          action: AuditAction.RepositoryAliasChange,
          op: SseOp.enum.updated,
          metadata: { from: current.alias },
        };
      },
    );
    return toRepository(row);
  }

  async remove(
    userId: string,
    { repositoryId, ...params }: RepositoryParam,
  ): Promise<void> {
    const actor = await this.access.authorize(
      params.ws,
      userId,
      'project.manage',
    );
    const project = await this.projects.find(actor, params.projectKey);
    const tenant = this.tenant(actor);
    const current = await this.findLive(tenant, project.id, repositoryId);
    const change: RepositoryChange = {
      actor,
      projectId: project.id,
      projectKey: project.key,
      row: current,
      action: AuditAction.RepositoryRemove,
      op: SseOp.enum.deleted,
    };
    const removed = await tenant.$transaction(async (tx) => {
      const { count } = await tx.projectRepository.updateMany({
        where: { id: current.id, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (count > 0) {
        await this.audit(tx, change);
      }
      return count > 0;
    });
    if (removed) {
      this.publish(change);
    }
  }

  private async insert(
    tx: RepositoryTx,
    fields: {
      actor: WorkspaceActor;
      projectId: string;
      projectKey: string;
      owner: string;
      name: string;
      alias: string;
    },
  ): Promise<RepositoryChange> {
    const { actor, projectId, projectKey, ...repository } = fields;
    const row = await tx.projectRepository.create({
      data: {
        workspaceId: actor.workspaceId,
        projectId,
        ...repository,
        createdBy: actor.userId,
      },
    });
    return {
      actor,
      projectId,
      projectKey,
      row,
      action: AuditAction.RepositoryAdd,
      op: SseOp.enum.created,
    };
  }

  /** 쓰기 트랜잭션을 돌리고 유일 제약을 어기면 별칭 · 레포 중 겹친 쪽의 409로 바꾼다. 커밋 뒤 SSE */
  private async write(
    tenant: TenantClient,
    projectId: string,
    alias: string,
    run: (tx: RepositoryTx) => Promise<RepositoryChange>,
  ): Promise<RepositoryRow> {
    let change: RepositoryChange;
    try {
      change = await tenant.$transaction(async (tx) => {
        const written = await run(tx);
        await this.audit(tx, written);
        return written;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      const aliasUsed = await tenant.projectRepository.findFirst({
        where: { projectId, alias, deletedAt: null },
        select: { id: true },
      });
      throw aliasUsed ? aliasTaken() : repositoryTaken();
    }
    this.publish(change);
    return change.row;
  }

  private async findLive(
    tenant: TenantClient,
    projectId: string,
    repositoryId: string,
  ): Promise<RepositoryRow> {
    const row = await tenant.projectRepository.findFirst({
      where: { id: repositoryId, projectId, deletedAt: null },
    });
    if (!row) {
      throw notFoundError(REPOSITORY_NOT_FOUND);
    }
    return row;
  }

  private async audit(
    tx: Pick<TenantClient, 'auditLog'>,
    change: RepositoryChange,
  ): Promise<void> {
    await recordAudit(tx, {
      workspaceId: change.actor.workspaceId,
      actorUserId: change.actor.userId,
      action: change.action,
      targetType: AuditTarget.Repository,
      targetId: change.row.id,
      targetLabel: `${change.projectKey} · ${change.row.alias} (${repositoryFullName(change.row.owner, change.row.name)})`,
      metadata: { projectId: change.projectId, ...change.metadata },
    });
  }

  private publish(change: RepositoryChange): void {
    this.events.publish(
      change.actor.workspaceId,
      projectRepositoryChanged(change.projectId, change.row.id, change.op),
      auditLogAdded(change.actor.workspaceId),
    );
  }

  private tenant(actor: WorkspaceActor): TenantClient {
    return this.db.tenant(actor.workspaceId);
  }
}
