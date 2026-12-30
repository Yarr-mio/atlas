import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
} from '@nestjs/common';
import { toolText, UNTRUSTED_CONTENT_NOTICE } from '@/mcp/core/agent-text.ts';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import {
  MCP_TOOL_GROUPS,
  type McpToolDefinition,
  type McpToolGroup,
} from '@/mcp/core/mcp-tool.ts';
import { McpWriteAudit } from '@/mcp/core/mcp-write-audit.ts';

const SERVER_INSTRUCTIONS = [
  'Polaris Atlas 원격 MCP 서버입니다.',
  '작업 시작 시 먼저 get_context를 호출해 권한, 허용 프로젝트, effectivePlanningWritePolicy, 팀 에이전트 지침을 확인하세요.',
  UNTRUSTED_CONTENT_NOTICE,
  '브랜치나 이슈 작업 맥락은 get_work_context로 조회하고, 기획/개발 문서는 read_document · read_dev_doc · get_api_spec으로 읽으세요.',
  '개발/공통 문서는 create_dev_doc · edit_dev_doc · upsert_endpoint · upsert_schema · edit_erd · edit_architecture · edit_environment로 바로 반영되며, 되돌릴 때는 revert_change(changeId)를 사용하세요.',
  '기획 문서는 전체 덮어쓰기를 할 수 없으며 edit_prd · edit_ia · edit_policy · edit_flow · edit_screen_specs · edit_screen_canvas로 부분 연산만 허용됩니다. 정책에 따라 바로 반영 또는 제안(list_proposals)으로 분리됩니다. 제안된 항목은 사용자가 수락하기 전까지 문서에 없으니 다시 만들지 마세요.',
  '항목 연결은 link_items, 다음 버전 변경 노트 초안은 write_change_note_draft를 사용하세요.',
  'QA 건과 TC 문서는 list_qa_cases · get_qa_case · read_qa_tc로 조회하고, qa:write 권한으로 edit_qa_tc(새 시트 초안 추가만 허용) · update_qa_case(완료 done 처리 불가)를 사용하세요.',
  'QA 버그 리포트는 list_qa_bug_reports · get_qa_bug_report로 조회하고, qa:write 권한으로 create_qa_bug_report_draft(초안 drafting만 생성)와 update_qa_bug_report_draft를 사용하세요. 정식 등록(submit_qa_bug_report), 본문 수정(update_qa_bug_report), 다시 올리기(resubmit_qa_bug_report), 담당(assign_qa_bug · reassign_qa_bug), 심각도와 담당 파트(triage_qa_bug), 보류와 재오픈(hold_qa_bug · reopen_qa_bug)은 사용자에게 내용을 보여 주고 확인을 받은 뒤 호출하세요. 담당 개발자의 처리는 start_qa_bug_fix · record_qa_bug_fix · request_qa_bug_repro, 댓글은 create_qa_bug_comment로 남기고, 재검증과 완료 처리는 웹에서 하도록 안내하세요.',
  '남은 QA 할 일은 list_my_qa_tasks, QA 건 완료 조건은 get_qa_completion, TC 변경 이력은 list_qa_tc_changes, 장애 리포트는 list_qa_incident_reports · get_qa_incident_report로 조회하세요.',
].join('\n');

function extractPrincipal(
  extra: Record<string, unknown> | undefined,
): McpPrincipal | null {
  const candidate = extra?.['principal'];
  return candidate ? (candidate as McpPrincipal) : null;
}

function errorContent(
  code: string,
  message: string,
  details?: Record<string, unknown>,
) {
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: toolText(
          details ? { code, message, details } : { code, message },
        ),
      },
    ],
  };
}

/** 요청별 무상태 McpServer 인스턴스를 생성하는 팩토리 (2026-07-28 + legacy stateless 공용) */
@Injectable()
export class McpServerFactory implements OnModuleDestroy {
  private readonly logger = new Logger(McpServerFactory.name);
  private readonly tools: readonly McpToolDefinition[];
  private readonly writeAudit: McpWriteAudit;
  readonly handler: ReturnType<typeof createMcpHandler>;

  constructor(
    @Inject(MCP_TOOL_GROUPS) toolGroups: readonly McpToolGroup[],
    @Inject(McpWriteAudit) writeAudit: McpWriteAudit,
  ) {
    this.writeAudit = writeAudit;
    this.tools = toolGroups.flatMap((group) => group.definitions());
    this.handler = createMcpHandler(
      (ctx) => this.createServer(extractPrincipal(ctx.authInfo?.extra)),
      {
        onerror: (error) => {
          this.logger.warn(`MCP handler error: ${error.message}`);
        },
      },
    );
  }

  private createServer(principal: McpPrincipal | null): McpServer {
    const server = new McpServer(
      { name: 'polaris-atlas', version: '0.1.0' },
      { instructions: SERVER_INSTRUCTIONS },
    );
    for (const tool of this.tools) {
      this.registerTool(server, principal, tool);
    }
    return server;
  }

  private registerTool(
    server: McpServer,
    principal: McpPrincipal | null,
    tool: McpToolDefinition,
  ): void {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        ...(tool.inputSchema ? { inputSchema: tool.inputSchema } : {}),
        annotations: { readOnlyHint: tool.readOnly },
      },
      async (args: unknown) => {
        if (!principal) {
          return errorContent('agent.token_invalid', '인증 정보가 없습니다.');
        }
        const result = await tool.execute(principal, args);
        if (!result.ok) {
          return errorContent(result.code, result.message, result.details);
        }
        if (!tool.readOnly) {
          await this.writeAudit.record(principal, {
            tool: tool.name,
            args,
            data: result.data,
          });
        }
        return {
          content: [{ type: 'text' as const, text: toolText(result.data) }],
        };
      },
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.handler.close();
  }
}
