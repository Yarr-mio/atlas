import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { AgentGrantController } from '@/modules/agent-grant/agent-grant.controller.ts';
import { AgentGrantService } from '@/modules/agent-grant/agent-grant.service.ts';
import { MeAgentGrantController } from '@/modules/agent-grant/me-agent-grant.controller.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

@Module({
  imports: [AuthModule, WorkspaceModule],
  controllers: [AgentGrantController, MeAgentGrantController],
  providers: [AgentGrantService],
  exports: [AgentGrantService],
})
export class AgentGrantModule {}
