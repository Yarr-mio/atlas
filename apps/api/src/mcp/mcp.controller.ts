import {
  type NodeServerResponseLike,
  toNodeHandler,
} from '@modelcontextprotocol/node';
import {
  All,
  Controller,
  Inject,
  Logger,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  McpBearerGuard,
  type McpRequest,
} from '@/mcp/auth/mcp-bearer.guard.ts';
import { McpOriginGuard } from '@/mcp/auth/mcp-origin.guard.ts';
import { McpRequestLimitGuard } from '@/mcp/auth/mcp-request-limit.guard.ts';
import { McpServerFactory } from '@/mcp/mcp.server.ts';

/** 원격 MCP Streamable HTTP 단일 진입점 (/mcp) */
@Controller('mcp')
@UseGuards(McpOriginGuard, McpBearerGuard, McpRequestLimitGuard)
export class McpController {
  private readonly logger = new Logger(McpController.name);
  private readonly nodeHandler: ReturnType<typeof toNodeHandler>;

  constructor(@Inject(McpServerFactory) factory: McpServerFactory) {
    this.nodeHandler = toNodeHandler(factory.handler, {
      onerror: (error) => {
        this.logger.warn(`MCP node adapter error: ${error.message}`);
      },
    });
  }

  @All()
  async handle(
    @Req() req: McpRequest,
    @Res() res: NodeServerResponseLike,
  ): Promise<void> {
    await this.nodeHandler(req, res, req.body);
  }
}
