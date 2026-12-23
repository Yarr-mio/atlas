import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
} from '@nestjs/common';
import type { McpPrincipal } from '@/mcp/core/mcp-principal.ts';
import {
  GET_CONTEXT_TOOL_NAME,
  GetContextTool,
} from '@/mcp/tools/get-context.tool.ts';

const SERVER_INSTRUCTIONS = [
  'Polaris Atlas 원격 MCP 서버입니다.',
  '작업 시작 시 먼저 get_context를 호출해 권한, 허용 프로젝트, effectivePlanningWritePolicy, 팀 에이전트 지침을 확인하세요.',
  '기획 문서는 전체 덮어쓰기를 할 수 없으며 anchor 기반 부분 연산만 허용됩니다.',
].join('\n');

function extractPrincipal(
  extra: Record<string, unknown> | undefined,
): McpPrincipal | null {
  const candidate = extra?.['principal'];
  return candidate ? (candidate as McpPrincipal) : null;
}

function errorContent(code: string, message: string) {
  return {
    isError: true,
    content: [
      { type: 'text' as const, text: JSON.stringify({ code, message }) },
    ],
  };
}

/** 요청별 무상태 McpServer 인스턴스를 생성하는 팩토리 (2026-07-28 + legacy stateless 공용) */
@Injectable()
export class McpServerFactory implements OnModuleDestroy {
  private readonly logger = new Logger(McpServerFactory.name);
  private readonly getContext: GetContextTool;
  readonly handler: ReturnType<typeof createMcpHandler>;

  constructor(@Inject(GetContextTool) getContext: GetContextTool) {
    this.getContext = getContext;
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
    this.registerGetContextTool(server, principal);
    return server;
  }

  private registerGetContextTool(
    server: McpServer,
    principal: McpPrincipal | null,
  ): void {
    server.registerTool(
      GET_CONTEXT_TOOL_NAME,
      {
        title: '팀 맥락 및 에이전트 지침 조회',
        description:
          '현재 연결된 사용자·팀·토큰 스코프·허용 프로젝트·effectivePlanningWritePolicy·팀 에이전트 지침을 반환합니다.',
      },
      async () => {
        if (!principal) {
          return errorContent('agent.token_invalid', '인증 정보가 없습니다.');
        }
        const result = await this.getContext.run(principal);
        if (!result.ok) {
          return errorContent(result.code, result.message);
        }
        return {
          content: [
            { type: 'text' as const, text: JSON.stringify(result.data) },
          ],
        };
      },
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.handler.close();
  }
}
