import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  DevDocAssigneeScope,
  type DevDocAssigneeParam,
  type DevDocParam,
  type DevDocProperties,
  ErrorCode,
  SseOp,
  type UpdateDevDocPropertiesInput,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { lockDevDoc, type TenantClient } from '@/infra/prisma/index.ts';
import { devDocChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { assertAssignable } from '@/modules/dev-doc/dev-doc-assignees.ts';
import { readFreeProperties } from '@/modules/dev-doc/dev-doc-free-properties.ts';
import {
  type DevDocContext,
  DevDocScope,
} from '@/modules/dev-doc/dev-doc-scope.ts';
import {
  BRANCH_INCLUDE,
  PERSON_SELECT,
  toBranchRepository,
  toDevBranch,
} from '@/modules/dev-doc/dev-doc-view.ts';

const DEV_DOC_NOT_FOUND = '개발 문서를 찾을 수 없습니다.';
const STATUS_UNSUPPORTED = '공통 고정 문서에는 상태가 없습니다.';
const ASSIGNEE_ON_FOLDER =
  '브랜치 폴더 문서의 담당은 폴더 담당입니다. 폴더에서 바꾸세요.';
const ISO_DATE_LENGTH = 10;
const MARKDOWN = 'markdown';

const PROPERTIES_INCLUDE = {
  branch: { include: BRANCH_INCLUDE },
  assignees: { select: PERSON_SELECT, orderBy: { userId: 'asc' as const } },
} as const;

type PropertiesRow = NonNullable<Awaited<ReturnType<typeof findRow>>>;

export function findRow(
  tenant: Pick<TenantClient, 'devDoc'>,
  projectId: string,
  devDocId: string,
) {
  return tenant.devDoc.findFirst({
    where: { id: devDocId, projectId, deletedAt: null },
    include: PROPERTIES_INCLUDE,
  });
}

export function toProperties(row: PropertiesRow): DevDocProperties {
  const free = readFreeProperties(row.id, row.properties);
  const branch = row.branch ? toDevBranch(row.branch) : null;
  return {
    devDocId: row.id,
    kind: row.kind,
    repository: row.branch ? toBranchRepository(row.branch.repository) : null,
    branch: branch
      ? {
          id: branch.id,
          name: branch.name,
          slug: branch.slug,
          status: branch.status,
        }
      : null,
    category: row.category,
    date: row.date ? row.date.toISOString().slice(0, ISO_DATE_LENGTH) : null,
    statusApplies: row.kind === MARKDOWN,
    status: row.kind === MARKDOWN ? free.status : null,
    tags: free.tags,
    assignees: branch
      ? { scope: DevDocAssigneeScope.enum.folder, people: branch.assignees }
      : {
          scope: DevDocAssigneeScope.enum.document,
          people: row.assignees.map(({ member }) => ({
            userId: member.user.id,
            name: member.user.name,
          })),
        },
  };
}

function devDocNotFound(): AppError {
  return notFoundError(DEV_DOC_NOT_FOUND);
}

/**
 * 오른쪽 속성 패널(D-3): 시스템 속성 · 자유 속성(status · tags) · 담당.
 * 자유 속성은 dev_doc.properties가 원본. 공통 문서 담당(D-15)은 여기서만 바꾼다
 */
@Injectable()
export class DevDocPropertiesService {
  private readonly scope: DevDocScope;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(DevDocScope) scope: DevDocScope,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.scope = scope;
    this.events = events;
  }

  async get(userId: string, params: DevDocParam): Promise<DevDocProperties> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const row = await findRow(tenant, project.id, params.devDocId);
    if (!row) {
      throw devDocNotFound();
    }
    return toProperties(row);
  }

  /** 준 칸만 바꾸고 다른 자유 속성은 그대로 둔다. 같은 문서의 동시 수정은 행 잠금으로 차례로 */
  async update(
    userId: string,
    params: DevDocParam,
    input: UpdateDevDocPropertiesInput,
  ): Promise<DevDocProperties> {
    const context = await this.scope.resolve(userId, params, 'document.edit');
    const { actor, project, tenant } = context;
    const row = await tenant.$transaction(async (tx) => {
      await lockDevDoc(tx, actor.workspaceId, params.devDocId);
      const current = await findRow(tx, project.id, params.devDocId);
      if (!current) {
        throw devDocNotFound();
      }
      if (input.status !== undefined && current.kind !== MARKDOWN) {
        throw new AppError(
          ErrorCode.DevDocStatusUnsupported,
          HttpStatus.BAD_REQUEST,
          STATUS_UNSUPPORTED,
        );
      }
      const raw =
        typeof current.properties === 'object' &&
        current.properties !== null &&
        !Array.isArray(current.properties)
          ? current.properties
          : {};
      await tx.devDoc.update({
        where: { id: current.id },
        data: {
          properties: {
            ...raw,
            ...(input.status === undefined ? {} : { status: input.status }),
            ...(input.tags === undefined ? {} : { tags: input.tags }),
          },
        },
      });
      return findRow(tx, project.id, current.id);
    });
    if (!row) {
      throw devDocNotFound();
    }
    this.publish(context, row.id);
    return toProperties(row);
  }

  /** 공통 문서 담당 추가(D-15). 이미 담당이면 그대로 */
  async addAssignee(
    userId: string,
    params: DevDocAssigneeParam,
  ): Promise<void> {
    const context = await this.scope.resolve(userId, params, 'document.edit');
    const doc = await this.commonDoc(context, params.devDocId);
    await assertAssignable(context.tenant, params.userId);
    const { count } = await context.tenant.devDocAssignee.createMany({
      data: {
        workspaceId: context.actor.workspaceId,
        devDocId: doc.id,
        userId: params.userId,
      },
      skipDuplicates: true,
    });
    if (count > 0) {
      this.publish(context, doc.id);
    }
  }

  async removeAssignee(
    userId: string,
    params: DevDocAssigneeParam,
  ): Promise<void> {
    const context = await this.scope.resolve(userId, params, 'document.edit');
    const doc = await this.commonDoc(context, params.devDocId);
    const { count } = await context.tenant.devDocAssignee.deleteMany({
      where: { devDocId: doc.id, userId: params.userId },
    });
    if (count > 0) {
      this.publish(context, doc.id);
    }
  }

  /** 담당을 문서에 다는 것은 공통 문서뿐. 브랜치 폴더 문서는 폴더 담당이라 400 */
  private async commonDoc(
    { project, tenant }: DevDocContext,
    devDocId: string,
  ): Promise<{ id: string }> {
    const doc = await tenant.devDoc.findFirst({
      where: { id: devDocId, projectId: project.id, deletedAt: null },
      select: { id: true, branchId: true },
    });
    if (!doc) {
      throw devDocNotFound();
    }
    if (doc.branchId !== null) {
      throw new AppError(
        ErrorCode.DevDocAssigneeOnFolder,
        HttpStatus.BAD_REQUEST,
        ASSIGNEE_ON_FOLDER,
      );
    }
    return doc;
  }

  private publish({ actor, project }: DevDocContext, devDocId: string): void {
    this.events.publish(
      actor.workspaceId,
      devDocChanged(project.id, devDocId, SseOp.enum.updated),
    );
  }
}
