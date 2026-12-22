import { Inject, Injectable } from '@nestjs/common';
import {
  type CreateLabelInput,
  type Label,
  type LabelList,
  type LabelParam,
  type ProjectParam,
  SseOp,
  type UpdateLabelInput,
} from '@polaris/schema';
import { onUniqueViolation } from '@/infra/prisma/index.ts';
import { issueChanged, RealtimeBus } from '@/infra/realtime/index.ts';
import { labelNotFound, labelTaken } from '@/modules/issue/issue-errors.ts';
import { type IssueContext, IssueScope } from '@/modules/issue/issue-scope.ts';

const LABEL_SELECT = { id: true, name: true, color: true } as const;

/** 프로젝트 라벨(이름 순). 만들기 · 고치기 · 지우기는 issue.edit, 같은 이름은 409 */
@Injectable()
export class LabelService {
  private readonly scope: IssueScope;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(IssueScope) scope: IssueScope,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.scope = scope;
    this.events = events;
  }

  async list(userId: string, params: ProjectParam): Promise<LabelList> {
    const { project, tenant } = await this.scope.resolve(userId, params);
    const items = await tenant.label.findMany({
      where: { projectId: project.id },
      select: LABEL_SELECT,
      orderBy: { name: 'asc' },
    });
    return { items };
  }

  async create(
    userId: string,
    params: ProjectParam,
    input: CreateLabelInput,
  ): Promise<Label> {
    const context = await this.scope.resolve(userId, params, 'issue.edit');
    const label = await onUniqueViolation(
      () =>
        context.tenant.label.create({
          data: {
            workspaceId: context.actor.workspaceId,
            projectId: context.project.id,
            name: input.name,
            color: input.color,
          },
          select: LABEL_SELECT,
        }),
      labelTaken,
    );
    this.publish(context, label.id, SseOp.enum.created);
    return label;
  }

  async update(
    userId: string,
    params: LabelParam,
    input: UpdateLabelInput,
  ): Promise<Label> {
    const context = await this.scope.resolve(userId, params, 'issue.edit');
    await this.find(context, params.labelId);
    const label = await onUniqueViolation(
      () =>
        context.tenant.label.update({
          where: { id: params.labelId },
          data: { name: input.name, color: input.color },
          select: LABEL_SELECT,
        }),
      labelTaken,
    );
    this.publish(context, label.id, SseOp.enum.updated);
    return label;
  }

  /** 라벨을 지우면 이슈에서도 빠진다(issue_label CASCADE) */
  async remove(userId: string, params: LabelParam): Promise<void> {
    const context = await this.scope.resolve(userId, params, 'issue.edit');
    await this.find(context, params.labelId);
    await context.tenant.label.delete({ where: { id: params.labelId } });
    this.publish(context, params.labelId, SseOp.enum.deleted);
  }

  private async find({ project, tenant }: IssueContext, labelId: string) {
    const row = await tenant.label.findFirst({
      where: { id: labelId, projectId: project.id },
      select: { id: true },
    });
    if (!row) {
      throw labelNotFound();
    }
  }

  private publish({ actor, project }: IssueContext, id: string, op: SseOp) {
    this.events.publish(actor.workspaceId, issueChanged(project.id, id, op));
  }
}
