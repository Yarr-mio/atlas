import { Module } from '@nestjs/common';
import { McpBearerGuard } from '@/mcp/auth/mcp-bearer.guard.ts';
import { McpOriginGuard } from '@/mcp/auth/mcp-origin.guard.ts';
import { DocWriteMutex } from '@/mcp/core/doc-write-mutex.ts';
import { InMemoryTokenBucket, RATE_LIMITER } from '@/mcp/core/rate-limiter.ts';
import { McpController } from '@/mcp/mcp.controller.ts';
import { McpServerFactory } from '@/mcp/mcp.server.ts';
import { OAuthMetadataController } from '@/mcp/oauth-metadata.controller.ts';
import { GetContextTool } from '@/mcp/tools/get-context.tool.ts';
import { AgentGrantModule } from '@/modules/agent-grant/agent-grant.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AgentGrantModule, WorkspaceModule, ProjectModule],
  controllers: [McpController, OAuthMetadataController],
  providers: [
    McpOriginGuard,
    McpBearerGuard,
    DocWriteMutex,
    { provide: RATE_LIMITER, useClass: InMemoryTokenBucket },
    GetContextTool,
    McpServerFactory,
  ],
  exports: [DocWriteMutex, RATE_LIMITER],
})
export class McpModule {}
