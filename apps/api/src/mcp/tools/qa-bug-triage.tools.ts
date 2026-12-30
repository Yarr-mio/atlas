import { Inject, Injectable } from '@nestjs/common';
import { HoldQaBugInput, TriageQaBugInput } from '@polaris/schema';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { ASK_FIRST, QaBugStepRunner } from '@/mcp/core/qa-bug-step.ts';
import {
  AssignQaBugToolInput,
  HoldQaBugToolInput,
  ReassignQaBugToolInput,
  ReopenQaBugInput,
  TriageQaBugToolInput,
} from '@/mcp/core/qa-bug-write-schemas.ts';
import { QaBugDetailService } from '@/modules/qa-case/qa-bug-detail.service.ts';
import { QaBugKindService } from '@/modules/qa-case/qa-bug-kind.service.ts';

type ToolResult = Promise<McpToolResult<unknown>>;

/** 버그 담당과 심각도와 보류 MCP 도구 묶음 */
@Injectable()
export class QaBugTriageTools implements McpToolGroup {
  private readonly bugs: QaBugDetailService;
  private readonly kinds: QaBugKindService;
  private readonly steps: QaBugStepRunner;

  constructor(
    @Inject(QaBugDetailService) bugs: QaBugDetailService,
    @Inject(QaBugKindService) kinds: QaBugKindService,
    @Inject(QaBugStepRunner) steps: QaBugStepRunner,
  ) {
    this.bugs = bugs;
    this.kinds = kinds;
    this.steps = steps;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'assign_qa_bug',
        title: 'QA 버그 담당 지정',
        description: `qa:write 권한으로 담당이 없는 버그 리포트에 담당 개발자를 정합니다. 맡은 사람에게 알림이 갑니다. 이미 담당이 있으면 거절되니 reassign_qa_bug를 사용하세요. ${ASK_FIRST}`,
        inputSchema: AssignQaBugToolInput,
        readOnly: false,
        execute: (principal, args) => this.runAssign(principal, args),
      },
      {
        name: 'reassign_qa_bug',
        title: 'QA 버그 담당 바꾸기',
        description: `qa:write 권한으로 이미 정한 담당 개발자를 다른 팀원으로 바꿉니다. 새 담당자, 이전 담당자, 보고한 사람에게 알림이 갑니다. 재검증 대기가 아니면 수정 대기(awaiting_fix)로 돌아갑니다. ${ASK_FIRST}`,
        inputSchema: ReassignQaBugToolInput,
        readOnly: false,
        execute: (principal, args) => this.runReassign(principal, args),
      },
      {
        name: 'triage_qa_bug',
        title: 'QA 버그 심각도와 담당 파트 수정',
        description: `qa:write 권한으로 심각도와 담당 파트에서 보낸 값만 바꿉니다. ownerPart에 null을 보내면 비웁니다. improvement는 개선 제안에만 쓸 수 있습니다. ${ASK_FIRST}`,
        inputSchema: TriageQaBugToolInput,
        readOnly: false,
        execute: (principal, args) => this.runTriage(principal, args),
      },
      {
        name: 'hold_qa_bug',
        title: 'QA 버그 보류',
        description: `qa:write 권한으로 이유와 메모를 남겨 버그 리포트를 보류(on_hold)합니다. 보고한 사람에게 알림이 갑니다. 담당을 지정한 사람만 할 수 있고, 지정 전이면 팀원 누구나 할 수 있습니다. ${ASK_FIRST}`,
        inputSchema: HoldQaBugToolInput,
        readOnly: false,
        execute: (principal, args) => this.runHold(principal, args),
      },
      {
        name: 'reopen_qa_bug',
        title: 'QA 버그 보류 재오픈',
        description: `qa:write 권한으로 보류(on_hold)한 버그 리포트를 수정 대기(awaiting_fix)로 다시 엽니다. 담당을 지정한 사람만 할 수 있고, 지정 전이면 팀원 누구나 할 수 있습니다. 완료한 리포트는 열 수 없습니다. ${ASK_FIRST}`,
        inputSchema: ReopenQaBugInput,
        readOnly: false,
        execute: (principal, args) => this.runReopen(principal, args),
      },
    ];
  }

  runAssign(principal: McpPrincipal, args: unknown): ToolResult {
    return this.steps.run(principal, {
      schema: AssignQaBugToolInput,
      args,
      apply: (userId, params, { assigneeId, via }) =>
        this.bugs.assign(userId, params, { assigneeId, via }),
      guidance: '담당을 바꿀 때는 reassign_qa_bug를 사용하세요.',
    });
  }

  runReassign(principal: McpPrincipal, args: unknown): ToolResult {
    return this.steps.run(principal, {
      schema: ReassignQaBugToolInput,
      args,
      apply: (userId, params, { assigneeId, via }) =>
        this.bugs.reassign(userId, params, { assigneeId }, via),
      guidance: '새 담당 개발자가 이어서 처리합니다.',
    });
  }

  runTriage(principal: McpPrincipal, args: unknown): ToolResult {
    return this.steps.run(principal, {
      schema: TriageQaBugToolInput,
      args,
      apply: (userId, params, input) =>
        this.kinds.triage(
          userId,
          params,
          TriageQaBugInput.parse(input),
          input.via,
        ),
      guidance: '이전 값과 바뀐 값은 get_qa_bug_report의 활동 기록에 있습니다.',
    });
  }

  runHold(principal: McpPrincipal, args: unknown): ToolResult {
    return this.steps.run(principal, {
      schema: HoldQaBugToolInput,
      args,
      apply: (userId, params, input) =>
        this.bugs.hold(userId, params, HoldQaBugInput.parse(input), input.via),
      guidance: '다시 진행할 때는 reopen_qa_bug를 사용하세요.',
    });
  }

  runReopen(principal: McpPrincipal, args: unknown): ToolResult {
    return this.steps.run(principal, {
      schema: ReopenQaBugInput,
      args,
      apply: (userId, params, { via }) => this.bugs.reopen(userId, params, via),
      guidance:
        '수정 대기로 돌아갔습니다. 담당이 없으면 assign_qa_bug로 정하세요.',
    });
  }
}
