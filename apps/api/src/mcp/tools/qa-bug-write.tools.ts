import { Inject, Injectable } from '@nestjs/common';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import type {
  McpToolDefinition,
  McpToolGroup,
  McpToolResult,
} from '@/mcp/core/mcp-tool.ts';
import { ASK_FIRST, QaBugStepRunner } from '@/mcp/core/qa-bug-step.ts';
import {
  ResubmitQaBugReportInput,
  SubmitQaBugReportInput,
  toQaBugPatch,
  UpdateQaBugReportDraftInput,
  UpdateQaBugReportInput,
} from '@/mcp/core/qa-bug-write-schemas.ts';
import { QaBugKindService } from '@/modules/qa-case/qa-bug-kind.service.ts';
import { QaBugService } from '@/modules/qa-case/qa-bug.service.ts';

type ToolResult = Promise<McpToolResult<unknown>>;

/** 보고자의 초안과 본문 쓰기 MCP 도구 묶음 */
@Injectable()
export class QaBugWriteTools implements McpToolGroup {
  private readonly reports: QaBugService;
  private readonly kinds: QaBugKindService;
  private readonly steps: QaBugStepRunner;

  constructor(
    @Inject(QaBugService) reports: QaBugService,
    @Inject(QaBugKindService) kinds: QaBugKindService,
    @Inject(QaBugStepRunner) steps: QaBugStepRunner,
  ) {
    this.reports = reports;
    this.kinds = kinds;
    this.steps = steps;
  }

  definitions(): readonly McpToolDefinition[] {
    return [
      {
        name: 'update_qa_bug_report_draft',
        title: 'QA 버그 리포트 초안 수정',
        description:
          'qa:write 권한으로 작성 중(drafting)인 초안에서 보낸 칸만 바꿉니다. 보내지 않은 칸은 그대로 두고, null을 보내면 비웁니다. 토큰 주인이 작성자일 때만 됩니다.',
        inputSchema: UpdateQaBugReportDraftInput,
        readOnly: false,
        execute: (principal, args) => this.runUpdateDraft(principal, args),
      },
      {
        name: 'submit_qa_bug_report',
        title: 'QA 버그 리포트 정식 등록',
        description: `qa:write 권한으로 저장된 초안을 그대로 올려 수정 대기(awaiting_fix)로 바꿉니다. 팀 전체에 보이고 되돌려 초안으로 만들 수 없습니다. 제목 · 기능 영역 · 심각도가 있어야 하고 토큰 주인이 작성자일 때만 됩니다. ${ASK_FIRST}`,
        inputSchema: SubmitQaBugReportInput,
        readOnly: false,
        execute: (principal, args) => this.runSubmit(principal, args),
      },
      {
        name: 'update_qa_bug_report',
        title: 'QA 버그 리포트 본문 수정',
        description: `qa:write 권한으로 올린 리포트의 제목과 본문에서 보낸 칸만 바꿉니다. 보내지 않은 칸은 그대로 두고, null을 보내면 비웁니다. 이전 값과 바뀐 값이 기록에 남습니다. 토큰 주인이 보고한 사람이고 상태가 수정 대기 · 재현 필요 · 수정 중 · 재검증 대기일 때만 됩니다. ${ASK_FIRST}`,
        inputSchema: UpdateQaBugReportInput,
        readOnly: false,
        execute: (principal, args) => this.runUpdateReport(principal, args),
      },
      {
        name: 'resubmit_qa_bug_report',
        title: 'QA 버그 리포트 다시 올리기',
        description: `qa:write 권한으로 재현 필요(needs_repro)인 리포트를 보완한 뒤 수정 대기(awaiting_fix)로 돌려보냅니다. 토큰 주인이 보고한 사람이고, 요청 뒤에 본문이나 댓글로 보완했을 때만 됩니다. ${ASK_FIRST}`,
        inputSchema: ResubmitQaBugReportInput,
        readOnly: false,
        execute: (principal, args) => this.runResubmit(principal, args),
      },
    ];
  }

  runUpdateDraft(principal: McpPrincipal, args: unknown): ToolResult {
    return this.steps.run(principal, {
      schema: UpdateQaBugReportDraftInput,
      args,
      apply: (userId, params, input) =>
        this.reports.patchDraft(userId, params, toQaBugPatch(input)),
      guidance:
        '초안은 작성자에게만 보입니다. 사용자가 내용을 확인하면 submit_qa_bug_report로 올리세요.',
    });
  }

  runSubmit(principal: McpPrincipal, args: unknown): ToolResult {
    return this.steps.run(principal, {
      schema: SubmitQaBugReportInput,
      args,
      apply: (userId, params, { via }) =>
        this.reports.submitDraft(userId, params, via),
      guidance:
        '리포트를 올렸습니다. 담당이 없으면 사용자에게 물어 assign_qa_bug로 정하세요.',
    });
  }

  runUpdateReport(principal: McpPrincipal, args: unknown): ToolResult {
    return this.steps.run(principal, {
      schema: UpdateQaBugReportInput,
      args,
      apply: (userId, params, input) =>
        this.kinds.patch(userId, params, toQaBugPatch(input), input.via),
      guidance:
        '재현 필요(needs_repro) 상태라면 보완을 마친 뒤 resubmit_qa_bug_report로 다시 올리세요.',
    });
  }

  runResubmit(principal: McpPrincipal, args: unknown): ToolResult {
    return this.steps.run(principal, {
      schema: ResubmitQaBugReportInput,
      args,
      apply: (userId, params, { via }) =>
        this.kinds.resubmit(userId, params, via),
      guidance: '수정 대기로 돌아갔습니다. 담당 개발자가 이어서 처리합니다.',
    });
  }
}
