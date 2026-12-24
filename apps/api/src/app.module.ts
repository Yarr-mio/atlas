import { Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { CollabModule } from '@/collab/collab.module.ts';
import { EnvModule } from '@/common/env/env.module.ts';
import { ProblemFilter } from '@/common/errors/problem.filter.ts';
import { LoggingModule } from '@/common/logging/logging.module.ts';
import { ZodValidationPipe } from '@/common/validation/zod-validation.pipe.ts';
import { EventsModule } from '@/events/events.module.ts';
import { MailModule } from '@/infra/mail/index.ts';
import { PrismaModule } from '@/infra/prisma/index.ts';
import { RealtimeModule } from '@/infra/realtime/index.ts';
import { StorageModule } from '@/infra/storage/index.ts';
import { AssetModule } from '@/modules/asset/asset.module.ts';
import { AgentGrantModule } from '@/modules/agent-grant/agent-grant.module.ts';
import { OAuthModule } from '@/modules/oauth/oauth.module.ts';
import { AccountModule } from '@/modules/account/account.module.ts';
import { AuthModule } from '@/modules/auth/auth.module.ts';
import { WorkspaceModule } from '@/modules/workspace/workspace.module.ts';
import { ProjectModule } from '@/modules/project/project.module.ts';
import { SearchModule } from '@/modules/search/search.module.ts';
import { TrashModule } from '@/modules/trash/trash.module.ts';
import { LinkReviewModule } from '@/modules/link-review/link-review.module.ts';
import { LinkTargetModule } from '@/modules/link-target/link-target.module.ts';
import { ChangeNoticeModule } from '@/modules/change-notice/change-notice.module.ts';
import { VersionModule } from '@/modules/version/version.module.ts';
import { IssueModule } from '@/modules/issue/issue.module.ts';
import { QaCaseModule } from '@/modules/qa-case/qa-case.module.ts';
import { DevDocModule } from '@/modules/dev-doc/dev-doc.module.ts';
import { DevLinkModule } from '@/modules/dev-link/dev-link.module.ts';
import { GitHubModule } from '@/modules/github/github.module.ts';
import { InboxMailModule } from '@/modules/inbox-mail/inbox-mail.module.ts';
import { InboxModule } from '@/modules/inbox/inbox.module.ts';
import { CommentModule } from '@/modules/comment/comment.module.ts';
import { PlanningProposalModule } from '@/modules/planning-proposal/planning-proposal.module.ts';
import { McpModule } from '@/mcp/mcp.module.ts';

@Module({
  imports: [
    EnvModule,
    LoggingModule,
    PrismaModule,
    MailModule,
    RealtimeModule,
    StorageModule,
    AuthModule,
    AccountModule,
    WorkspaceModule,
    ProjectModule,
    EventsModule,
    CollabModule,
    AssetModule,
    TrashModule,
    LinkTargetModule,
    LinkReviewModule,
    SearchModule,
    VersionModule,
    ChangeNoticeModule,
    QaCaseModule,
    IssueModule,
    DevDocModule,
    DevLinkModule,
    GitHubModule,
    InboxModule,
    CommentModule,
    InboxMailModule,
    AgentGrantModule,
    OAuthModule,
    PlanningProposalModule,
    McpModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: ProblemFilter },
    { provide: APP_PIPE, useClass: ZodValidationPipe },
  ],
})
export class AppModule {}
