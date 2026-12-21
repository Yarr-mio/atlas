import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { canApprove } from '@polaris/policy';
import {
  ErrorCode,
  PLANNING_KIND_LABEL,
  type RevokeVersionApprovalInput,
  SseOp,
  type VersionParam,
} from '@polaris/schema';
import { AppError, notFoundError } from '@/common/errors/app-error.ts';
import { onUniqueViolation } from '@/infra/prisma/index.ts';
import {
  auditLogAdded,
  RealtimeBus,
  versionApprovalChanged,
} from '@/infra/realtime/index.ts';
import { PlanningApproverService } from '@/modules/project/planning-approver.service.ts';
import {
  type ApprovalTarget,
  approvalLabel,
  type ApprovalTx,
  writeApproval,
  writeRevocation,
} from '@/modules/version/write-approval.ts';
import { VersionScope } from '@/modules/version/version-scope.ts';

const NOT_APPROVER = '기획 문서 승인자만 승인 · 승인 취소할 수 있습니다.';
const VERSION_NOT_FOUND = '버전을 찾을 수 없습니다.';
const ALREADY_APPROVED = '이미 승인된 버전입니다.';

interface ApprovalContext {
  target: ApprovalTarget;
  projectId: string;
  documentId: string;
  run: <T>(write: (tx: ApprovalTx) => Promise<T>) => Promise<T>;
}

/** 버전 승인 · 승인 취소(CD-32 · CD-33). 권한은 역할이 아니라 프로젝트의 기획 문서 승인자 목록(version.approve) */
@Injectable()
export class VersionApprovalService {
  private readonly scope: VersionScope;
  private readonly approvers: PlanningApproverService;
  private readonly bus: RealtimeBus;

  constructor(
    @Inject(VersionScope) scope: VersionScope,
    @Inject(PlanningApproverService) approvers: PlanningApproverService,
    @Inject(RealtimeBus) bus: RealtimeBus,
  ) {
    this.scope = scope;
    this.approvers = approvers;
    this.bus = bus;
  }

  async approve(userId: string, params: VersionParam): Promise<void> {
    const context = await this.authorize(userId, params);
    await onUniqueViolation(
      () => context.run((tx) => writeApproval(tx, context.target)),
      () =>
        new AppError(
          ErrorCode.VersionAlreadyApproved,
          HttpStatus.CONFLICT,
          ALREADY_APPROVED,
        ),
    );
    this.publish(context, SseOp.enum.created);
  }

  async revoke(
    userId: string,
    params: VersionParam,
    { reason }: RevokeVersionApprovalInput,
  ): Promise<void> {
    const context = await this.authorize(userId, params);
    await context.run((tx) => writeRevocation(tx, context.target, reason));
    this.publish(context, SseOp.enum.updated);
  }

  /** 팀 · 프로젝트 · 문서 · 버전을 확정하고 승인자 목록에 없으면 403 */
  private async authorize(
    userId: string,
    { versionId, ...params }: VersionParam,
  ): Promise<ApprovalContext> {
    const { actor, project, tenant, document } = await this.scope.resolve(
      userId,
      params,
    );
    const approverIds = await this.approvers.approverIds(tenant, project.id);
    if (!canApprove(actor, { workspaceId: project.workspaceId, approverIds })) {
      throw new AppError(
        ErrorCode.AuthForbidden,
        HttpStatus.FORBIDDEN,
        NOT_APPROVER,
      );
    }
    const version = await tenant.documentVersion.findFirst({
      where: { id: versionId, documentId: document.id },
      select: { id: true, label: true },
    });
    if (!version) {
      throw notFoundError(VERSION_NOT_FOUND);
    }
    return {
      target: {
        workspaceId: actor.workspaceId,
        userId,
        versionId: version.id,
        label: approvalLabel(
          project.key,
          PLANNING_KIND_LABEL[document.type],
          version.label,
        ),
      },
      projectId: project.id,
      documentId: document.id,
      run: (write) => tenant.$transaction(write),
    };
  }

  private publish(context: ApprovalContext, op: SseOp): void {
    this.bus.publish(
      context.target.workspaceId,
      versionApprovalChanged(
        context.projectId,
        context.documentId,
        context.target.versionId,
        op,
      ),
      auditLogAdded(context.target.workspaceId),
    );
  }
}
