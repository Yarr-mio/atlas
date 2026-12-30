import { Inject, Injectable } from '@nestjs/common';
import {
  type QaCase,
  type QaCaseParam,
  type QaCompletion,
  type RequestQaCompletionInput,
  type ReturnQaCompletionInput,
  SseOp,
} from '@polaris/schema';
import { lockQaCase } from '@/infra/prisma/index.ts';
import {
  inboxItemChanged,
  qaCaseChanged,
  RealtimeBus,
} from '@/infra/realtime/index.ts';
import { QaCaseService } from '@/modules/qa-case/qa-case.service.ts';
import {
  type CompletionActor,
  confirmCompletion,
  requestCompletion,
  returnCompletion,
} from '@/modules/qa-case/qa-completion-flow.ts';
import {
  type CompletionTx,
  readCompletion,
} from '@/modules/qa-case/qa-completion-view.ts';
import { QaTcAccess } from '@/modules/qa-case/qa-tc-access.ts';

/** QA 건 완료 조건 조회와 완료 요청, 확인, 되돌리기, MCP는 조회만 사용 */
@Injectable()
export class QaCompletionService {
  private readonly access: QaTcAccess;
  private readonly cases: QaCaseService;
  private readonly events: RealtimeBus;

  constructor(
    @Inject(QaTcAccess) access: QaTcAccess,
    @Inject(QaCaseService) cases: QaCaseService,
    @Inject(RealtimeBus) events: RealtimeBus,
  ) {
    this.access = access;
    this.cases = cases;
    this.events = events;
  }

  async get(userId: string, params: QaCaseParam): Promise<QaCompletion> {
    const { actor } = await this.access.scope(userId, params, false);
    return readCompletion(this.access.tenant(actor), params.qaCaseId);
  }

  request(
    userId: string,
    params: QaCaseParam,
    input: RequestQaCompletionInput,
  ): Promise<QaCase> {
    return this.write(userId, params, (tx, actor) =>
      requestCompletion(tx, actor, {
        qaCaseId: params.qaCaseId,
        memo: input.memo ?? '',
      }),
    );
  }

  /** 지정한 사람이 아니어도 qa.edit 권한이 있으면 가능 */
  confirm(userId: string, params: QaCaseParam): Promise<QaCase> {
    return this.write(userId, params, (tx, actor) =>
      confirmCompletion(tx, actor, params.qaCaseId),
    );
  }

  /** 확인과 같은 권한 */
  returnToTest(
    userId: string,
    params: QaCaseParam,
    input: ReturnQaCompletionInput,
  ): Promise<QaCase> {
    return this.write(userId, params, (tx, actor) =>
      returnCompletion(tx, actor, {
        qaCaseId: params.qaCaseId,
        memo: input.memo ?? '',
      }),
    );
  }

  private async write(
    userId: string,
    params: QaCaseParam,
    run: (tx: CompletionTx, actor: CompletionActor) => Promise<string[]>,
  ): Promise<QaCase> {
    const { actor, projectId } = await this.access.scope(userId, params, true);
    const { workspaceId } = actor;
    const recipients = await this.access
      .tenant(actor)
      .$transaction(async (tx) => {
        await lockQaCase(tx, workspaceId, params.qaCaseId);
        return run(tx, { workspaceId, projectId, userId });
      });
    this.events.publish(
      workspaceId,
      qaCaseChanged(projectId, params.qaCaseId, SseOp.enum.updated),
      ...[...new Set(recipients)].map((id) =>
        inboxItemChanged(id, SseOp.enum.updated),
      ),
    );
    return this.cases.get(userId, params);
  }
}
