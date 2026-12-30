export { Database } from '@/infra/prisma/database.ts';
export type { GlobalClient } from '@/infra/prisma/database.ts';
export type { TenantClient } from '@/infra/prisma/tenant-client.ts';
export { isUniqueViolation, onUniqueViolation } from '@/infra/prisma/errors.ts';
export {
  databaseNow,
  lockCommentThread,
  lockDevDoc,
  lockDocument,
  lockGitHubPullRequest,
  lockIssues,
  lockQaBugReport,
  lockQaCase,
  lockUser,
} from '@/infra/prisma/row-lock.ts';
export { lastStatusUpdates } from '@/infra/prisma/last-status-update.ts';
export type { LastStatusUpdateRow } from '@/infra/prisma/last-status-update.ts';
export type { AnchorSearchRow } from '@/infra/prisma/anchor-search.ts';
export type { DevDocSearchRow } from '@/infra/prisma/dev-doc-search.ts';
export { PrismaModule } from '@/infra/prisma/prisma.module.ts';
export * from '@/infra/prisma/generated/enums.ts';
export type {
  AgentGrant,
  Anchor,
  Asset,
  AuditLog,
  AuthIdentity,
  Document,
  Link,
  OAuthAuthCode,
  Project,
  Session,
  TrashItem,
  User,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
  Prisma,
} from '@/infra/prisma/generated/client.ts';
