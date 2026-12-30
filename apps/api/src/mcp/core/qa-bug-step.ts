import { Inject, Injectable } from '@nestjs/common';
import {
  type ProjectParam,
  QA_BUG_VIA_MAX,
  type QaBugDetail,
  type QaBugParam,
} from '@polaris/schema';
import type { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type { McpToolResult } from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import type { StartQaBugFixInput } from '@/mcp/core/qa-bug-flow-schemas.ts';
import { resolveBugTargetSeq } from '@/mcp/core/qa-format.ts';
import { writeQa } from '@/mcp/core/qa-tool-run.ts';
import { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import { AuditService } from '@/modules/workspace/audit.service.ts';

const FALLBACK_AGENT_NAME = 'MCP';

/** 팀원에게 영향을 주는 쓰기 도구의 설명에 붙이는 안내 */
export const ASK_FIRST =
  '팀원에게 알림이 가거나 다른 사람의 화면이 바뀌므로 사용자에게 내용을 보여 주고 확인을 받은 뒤 호출하세요.';

export type QaBugTarget = z.infer<typeof StartQaBugFixInput>;

type Written = Pick<QaBugDetail, 'seq' | 'key' | 'status'> &
  Partial<Pick<QaBugDetail, 'fixRound'>>;

export interface QaBugStep<T extends QaBugTarget> {
  schema: z.ZodType<T>;
  args: unknown;
  /** 웹과 같은 권한과 상태 확인을 거치는 서비스 호출 */
  apply: (
    userId: string,
    params: QaBugParam,
    input: T & { via: string },
  ) => Promise<Written>;
  guidance: string;
}

/** 대상 버그를 찾아 연결 이름과 함께 처리하는 QA 버그 쓰기 */
@Injectable()
export class QaBugStepRunner {
  private readonly guard: McpToolGuard;
  private readonly bugs: QaBugDetailService;
  private readonly audits: AuditService;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(QaBugDetailService) bugs: QaBugDetailService,
    @Inject(AuditService) audits: AuditService,
  ) {
    this.guard = guard;
    this.bugs = bugs;
    this.audits = audits;
  }

  run<T extends QaBugTarget>(
    principal: McpPrincipal,
    { schema, args, apply, guidance }: QaBugStep<T>,
  ): Promise<McpToolResult<unknown>> {
    const { userId, workspaceId } = principal.actor;
    return writeQa(this.guard, principal, {
      schema,
      args,
      run: async (input, params) => {
        const bugId = await this.bugIdOf(userId, params, input);
        if (bugId === null) {
          return {
            ok: false,
            code: 'agent.invalid_input',
            message: 'bugId, seq 또는 bugKey(예: BUG-1) 중 하나가 필요합니다.',
          };
        }
        const name = await this.audits.agentName(
          workspaceId,
          principal.grantId,
        );
        const via = (name ?? FALLBACK_AGENT_NAME).slice(0, QA_BUG_VIA_MAX);
        /** 읽기 스코프와 관계없이 다른 사람의 글을 뺀 응답 */
        const { seq, key, status, fixRound } = await apply(
          userId,
          { ...params, bugId },
          { ...input, via },
        );
        return {
          ok: true,
          data: { bugId, seq, key, status, fixRound, guidance: [guidance] },
        };
      },
    });
  }

  private async bugIdOf(
    userId: string,
    { ws, projectKey }: ProjectParam,
    target: QaBugTarget,
  ): Promise<string | null> {
    if (target.bugId) {
      return target.bugId;
    }
    const seq = resolveBugTargetSeq(target);
    return seq === null
      ? null
      : (await this.bugs.getBySeq(userId, ws, projectKey, seq)).id;
  }
}
