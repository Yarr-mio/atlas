import { Module } from '@nestjs/common';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { GitHubAppModule } from '@/modules/github/github-app.module.ts';
import { GitHubConnectController } from '@/modules/github/github-connect.controller.ts';
import { GitHubConnectService } from '@/modules/github/github-connect.service.ts';
import { GitHubConnectScope } from '@/modules/github/github-connect-scope.ts';
import { GitHubConnectState } from '@/modules/github/github-connect-state.ts';
import { GitHubWebhookController } from '@/modules/github/github-webhook.controller.ts';
import { GitHubWebhookService } from '@/modules/github/github-webhook.service.ts';
import { RepositoryConnector } from '@/modules/github/repository-connector.service.ts';
import { WebhookApplier } from '@/modules/github/webhook-applier.service.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';

/** GitHub App(W15-01): 레포 연결 · 웹훅 */
@Module({
  imports: [AuthModule, WorkspaceModule, ProjectModule, GitHubAppModule],
  controllers: [GitHubConnectController, GitHubWebhookController],
  providers: [
    GitHubConnectService,
    GitHubConnectScope,
    GitHubConnectState,
    RepositoryConnector,
    GitHubWebhookService,
    WebhookApplier,
  ],
})
export class GitHubModule {}
