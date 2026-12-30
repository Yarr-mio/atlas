import { Inject, Injectable } from '@nestjs/common';
import {
  CommentQaBugInput,
  FixQaBugInput,
  NeedsReproQaBugInput,
} from '@polaris/schema';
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
import { QaBugStepRunner } from '@/mcp/core/qa-bug-step.ts';
import { readQa } from '@/mcp/core/qa-tool-run.ts';
import { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';

type ToolResult = Promise<McpToolResult<unknown>>;

/** 담당 후보 조회와 담당 개발자의 버그 처리 MCP 도구 묶음 */
@Injectable()
export class QaBugFlowTools implements McpToolGroup {
  private readonly guard: McpToolGuard;
  private readonly bugs: QaBugDetailService;
  private readonly steps: QaBugStepRunner;

  constructor(
    @Inject(McpToolGuard) guard: McpToolGuard,
    @Inject(QaBugDetailService) bugs: QaBugDetailService,
    @Inject(QaBugStepRunner) steps: QaBugStepRunner,
  ) {
    this.guard = guard;
    this.bugs = bugs;
    this.steps = steps;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'list_qa_bug_assignees',
        title: 'QA 버그 담당 후보 조회',
        description:
          '버그 리포트를 맡을 수 있는 팀원과 각자 지금 맡은 수정 대기 · 수정 중 건수(fixCount)를 조회합니다. 담당은 assign_qa_bug · reassign_qa_bug로 정합니다.',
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
    return this.steps.run(principal, {
      schema: StartQaBugFixInput,
      args,
      apply: (userId, params, { via }) =>
        this.bugs.startFix(userId, params, { via }),
      guidance:
        '수정을 마치면 record_qa_bug_fix로 원인과 조치를 기록하세요. 재현되지 않으면 request_qa_bug_repro를 사용하세요.',
    });
  }

  runRecordFix(principal: McpPrincipal, args: unknown): ToolResult {
    return this.steps.run(principal, {
      schema: RecordQaBugFixInput,
      args,
      apply: (userId, params, input) =>
        this.bugs.fix(userId, params, FixQaBugInput.parse(input)),
      guidance:
        '재검증 대기로 넘어갔습니다. 재검증 결과는 2차 테스트를 맡은 사람이 웹에서 기록합니다.',
    });
  }

  runRequestRepro(principal: McpPrincipal, args: unknown): ToolResult {
    return this.steps.run(principal, {
      schema: RequestQaBugReproInput,
      args,
      apply: (userId, params, input) =>
        this.bugs.needsRepro(userId, params, NeedsReproQaBugInput.parse(input)),
      guidance:
        '보고한 사람이 내용을 보완해 다시 올립니다. 다시 고칠 수 있게 되면 start_qa_bug_fix를 호출하세요.',
    });
  }

  runComment(principal: McpPrincipal, args: unknown): ToolResult {
    return this.steps.run(principal, {
      schema: CreateQaBugCommentInput,
      args,
      apply: (userId, params, input) =>
        this.bugs.comment(userId, params, CommentQaBugInput.parse(input)),
      guidance: '댓글은 get_qa_bug_report의 활동 기록에서 확인하세요.',
    });
  }
}
