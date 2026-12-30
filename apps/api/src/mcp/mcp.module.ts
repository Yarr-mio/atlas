import { Module } from '@nestjs/common';
import { McpBearerGuard } from '@/mcp/auth/mcp-bearer.guard.ts';
import { McpOriginGuard } from '@/mcp/auth/mcp-origin.guard.ts';
import { McpRequestLimitGuard } from '@/mcp/auth/mcp-request-limit.guard.ts';
import { MCP_TOOL_GROUPS, type McpToolGroup } from '@/mcp/core/mcp-tool.ts';
import { McpToolGuard } from '@/mcp/core/mcp-tool-guard.ts';
import { McpWriteAudit } from '@/mcp/core/mcp-write-audit.ts';
import { QaBugStepRunner } from '@/mcp/core/qa-bug-step.ts';
import { InMemoryTokenBucket, RATE_LIMITER } from '@/mcp/core/rate-limiter.ts';
import { McpController } from '@/mcp/mcp.controller.ts';
import { McpServerFactory } from '@/mcp/mcp.server.ts';
import { OAuthMetadataController } from '@/mcp/oauth-metadata.controller.ts';
import { ApiSpecWriteTools } from '@/mcp/tools/api-spec-write.tools.ts';
import { CommentTools } from '@/mcp/tools/comment.tools.ts';
import { ContextSearchLinkTools } from '@/mcp/tools/context-search-link.tools.ts';
import { DevDocReadTools } from '@/mcp/tools/dev-doc-read.tools.ts';
import { DevDocWriteTools } from '@/mcp/tools/dev-doc-write.tools.ts';
import { FixedDocWriteTools } from '@/mcp/tools/fixed-doc-write.tools.ts';
import { GetContextTool } from '@/mcp/tools/get-context.tool.ts';
import { IssueDetailTool } from '@/mcp/tools/issue-detail.tool.ts';
import { IssueReadTools } from '@/mcp/tools/issue-read.tools.ts';
import { IssueWriteTools } from '@/mcp/tools/issue-write.tools.ts';
import { PlanningReadTools } from '@/mcp/tools/planning-read.tools.ts';
import { PlanningWriteTools } from '@/mcp/tools/planning-write.tools.ts';
import { PlanningProposalMetaTools } from '@/mcp/tools/planning-proposal-meta.tools.ts';
import { QaBugFlowTools } from '@/mcp/tools/qa-bug-flow.tools.ts';
import { QaBugTriageTools } from '@/mcp/tools/qa-bug-triage.tools.ts';
import { QaBugWriteTools } from '@/mcp/tools/qa-bug-write.tools.ts';
import { QaBugTools } from '@/mcp/tools/qa-bug.tools.ts';
import { QaCaseProgressTools } from '@/mcp/tools/qa-case-progress.tools.ts';
import { QaIncidentTools } from '@/mcp/tools/qa-incident.tools.ts';
import { QaReadTools } from '@/mcp/tools/qa-read.tools.ts';
import { QaTaskTools } from '@/mcp/tools/qa-task.tools.ts';
import { QaWriteTools } from '@/mcp/tools/qa-write.tools.ts';
import { AgentGrantModule } from '@/modules/agent-grant/agent-grant.module.ts';
import { CommentModule } from '@/modules/comment/comment.module.ts';
import { DevDocModule } from '@/modules/dev-doc/dev-doc.module.ts';
import { DocumentModule } from '@/modules/document/document.module.ts';
import { IssueModule } from '@/modules/issue/issue.module.ts';
import { LinkTargetModule } from '@/modules/link-target/link-target.module.ts';
import { PlanningProposalModule } from '@/modules/planning-proposal/planning-proposal.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { QaCaseModule } from '@/modules/qa-case/qa-case.module.ts';
import { SearchModule } from '@/modules/search/search.module.ts';
import { VersionModule } from '@/modules/version/version.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

const TOOL_GROUP_CLASSES = [
  GetContextTool,
  ContextSearchLinkTools,
  PlanningReadTools,
  PlanningWriteTools,
  PlanningProposalMetaTools,
  DevDocReadTools,
  DevDocWriteTools,
  ApiSpecWriteTools,
  FixedDocWriteTools,
  IssueReadTools,
  IssueDetailTool,
  IssueWriteTools,
  CommentTools,
  QaReadTools,
  QaWriteTools,
  QaBugTools,
  QaBugWriteTools,
  QaBugTriageTools,
  QaBugFlowTools,
  QaTaskTools,
  QaCaseProgressTools,
  QaIncidentTools,
] as const;

@Module({
  imports: [
    AgentGrantModule,
    WorkspaceModule,
    ProjectModule,
    SearchModule,
    LinkTargetModule,
    DocumentModule,
    VersionModule,
    PlanningProposalModule,
    DevDocModule,
    IssueModule,
    CommentModule,
    QaCaseModule,
  ],
  controllers: [McpController, OAuthMetadataController],
  providers: [
    McpOriginGuard,
    McpBearerGuard,
    McpRequestLimitGuard,
    { provide: RATE_LIMITER, useClass: InMemoryTokenBucket },
    McpToolGuard,
    McpWriteAudit,
    QaBugStepRunner,
    ...TOOL_GROUP_CLASSES,
    {
      provide: MCP_TOOL_GROUPS,
      useFactory: (...groups: McpToolGroup[]) => groups,
      inject: [...TOOL_GROUP_CLASSES],
    },
    McpServerFactory,
  ],
  exports: [RATE_LIMITER],
})
export class McpModule {}
