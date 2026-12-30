import { Inject, Injectable } from '@nestjs/common';
import {
  CommentQaBugInput,
  FixQaBugInput,
  NeedsReproQaBugInput,
  type ProjectParam,
  QA_BUG_VIA_MAX,
  type QaBugDetail,
  type QaBugParam,
} from '@polaris/schema';
import type { z } from 'zod';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import {
  CreateQaBugCommentInput,
  ListQaBugAssigneesInput,
  RecordQaBugFixInput,
  RequestQaBugReproInput,
  StartQaBugFixInput,
} from '@/mcp/core/qa-bug-flow-schemas.ts';
import { resolveBugTargetSeq } from '@/mcp/core/qa-format.ts';
import { readQa, writeQa } from '@/mcp/core/qa-tool-run.ts';
import { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import { AuditService } from '@/modules/workspace/audit.service.ts';

const FALLBACK_AGENT_NAME = 'MCP';

type BugTarget = z.infer<typeof StartQaBugFixInput>;
type ToolResult = Promise<McpToolResult<unknown>>;

interface FlowStep<T extends BugTarget> {
  schema: z.ZodType<T>;
  args: unknown;
  /** 권한과 상태는 웹과 같은 서비스가 확인 */
  apply: (
    userId: string,
    params: QaBugParam,
    input: T & { via: string },
  ) => Promise<QaBugDetail>;
  guidance: string;
}

/** 담당 후보 조회와 담당 개발자의 버그 처리 MCP 도구 묶음 */
@Injectable()
export class QaBugFlowTools implements McpToolGroup {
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

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'list_qa_bug_assignees',
        title: 'QA 버그 담당 후보 조회',
        description:
          '버그 리포트를 맡을 수 있는 팀원과 각자 지금 맡은 수정 대기 · 수정 중 건수(fixCount)를 조회합니다. 담당 지정은 웹에서 합니다.',
        inputSchema: ListQaBugAssigneesInput,
        readOnly: true,
        execute: (principal, args) => this.runListAssignees(principal, args),
      },
      {
        name: 'start_qa_bug_fix',
        title: 'QA 버그 수정 시작',
        description:
          'qa:write 권한으로 버그 리포트를 수정 중(fixing)으로 바꿉니다. 토큰 주인이 담당 개발자이고 상태가 수정 대기(awaiting_fix)나 재현 필요(needs_repro)일 때만 됩니다.',
        inputSchema: StartQaBugFixInput,
        readOnly: false,
        execute: (principal, args) => this.runStartFix(principal, args),
      },
      {
        name: 'record_qa_bug_fix',
        title: 'QA 버그 해결 기록',
        description:
          'qa:write 권한으로 원인과 조치를 기록하고 재검증 대기(awaiting_reverify)로 넘깁니다. 2차 테스트를 맡을 사람에게 알림이 갑니다. 토큰 주인이 담당 개발자이고 상태가 수정 중(fixing)일 때만 됩니다. 실제로 고치고 확인한 내용만 적으세요.',
        inputSchema: RecordQaBugFixInput,
        readOnly: false,
        execute: (principal, args) => this.runRecordFix(principal, args),
      },
      {
        name: 'request_qa_bug_repro',
        title: 'QA 버그 재현 필요로 돌려보내기',
        description:
          'qa:write 권한으로 버그 리포트를 재현 필요(needs_repro)로 돌려보냅니다. 보고한 사람에게 알림이 갑니다. 토큰 주인이 담당 개발자이고 상태가 수정 대기(awaiting_fix)나 수정 중(fixing)일 때만 됩니다.',
        inputSchema: RequestQaBugReproInput,
        readOnly: false,
        execute: (principal, args) => this.runRequestRepro(principal, args),
      },
      {
        name: 'create_qa_bug_comment',
        title: 'QA 버그 댓글 작성',
        description:
          'qa:write 권한으로 버그 리포트의 활동 기록에 댓글을 남깁니다. 상태는 바뀌지 않습니다.',
        inputSchema: CreateQaBugCommentInput,
        readOnly: false,
        execute: (principal, args) => this.runComment(principal, args),
      },
    ];
  }

  runListAssignees(principal: McpPrincipal, args: unknown): ToolResult {
    return readQa(this.guard, principal, {
      schema: ListQaBugAssigneesInput,
      args,
      run: async (_input, { ws, projectKey }) => ({
        ok: true,
        data: {
          projectKey,
          items: await this.bugs.assigneeOptions(
            principal.actor.userId,
            ws,
            projectKey,
          ),
        },
      }),
    });
  }

  runStartFix(principal: McpPrincipal, args: unknown): ToolResult {
    return this.step(principal, {
      schema: StartQaBugFixInput,
      args,
      apply: (userId, params, { via }) =>
        this.bugs.startFix(userId, params, { via }),
      guidance:
        '수정을 마치면 record_qa_bug_fix로 원인과 조치를 기록하세요. 재현되지 않으면 request_qa_bug_repro를 사용하세요.',
    });
  }

  runRecordFix(principal: McpPrincipal, args: unknown): ToolResult {
    return this.step(principal, {
      schema: RecordQaBugFixInput,
      args,
      apply: (userId, params, input) =>
        this.bugs.fix(userId, params, FixQaBugInput.parse(input)),
      guidance:
        '재검증 대기로 넘어갔습니다. 재검증 결과는 2차 테스트를 맡은 사람이 웹에서 기록합니다.',
    });
  }

  runRequestRepro(principal: McpPrincipal, args: unknown): ToolResult {
    return this.step(principal, {
      schema: RequestQaBugReproInput,
      args,
      apply: (userId, params, input) =>
        this.bugs.needsRepro(userId, params, NeedsReproQaBugInput.parse(input)),
      guidance:
        '보고한 사람이 웹에서 내용을 보완합니다. 다시 고칠 수 있게 되면 start_qa_bug_fix를 호출하세요.',
    });
  }

  runComment(principal: McpPrincipal, args: unknown): ToolResult {
    return this.step(principal, {
      schema: CreateQaBugCommentInput,
      args,
      apply: (userId, params, input) =>
        this.bugs.comment(userId, params, CommentQaBugInput.parse(input)),
      guidance: '댓글은 get_qa_bug_report의 활동 기록에서 확인하세요.',
    });
  }

  private step<T extends BugTarget>(
    principal: McpPrincipal,
    { schema, args, apply, guidance }: FlowStep<T>,
  ): ToolResult {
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
        const bug = await apply(
          userId,
          { ...params, bugId },
          { ...input, via },
        );
        /** 읽기 스코프와 관계없이 다른 사람의 글은 빼고 응답 */
        const { seq, key, status, fixRound } = bug;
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
    target: BugTarget,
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
