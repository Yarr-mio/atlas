export { Database } from '@/infra/prisma/database.ts';
export type { GlobalClient } from '@/infra/prisma/database.ts';
export type { TenantClient } from '@/infra/prisma/tenant-client.ts';
export { isUniqueViolation } from '@/infra/prisma/errors.ts';
export { PrismaModule } from '@/infra/prisma/prisma.module.ts';
export * from '@/infra/prisma/generated/enums.ts';
export type {
  Anchor,
  Asset,
  AuditLog,
  AuthIdentity,
  Document,
  Link,
  Project,
  Session,
  TrashItem,
  User,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
} from '@/infra/prisma/generated/client.ts';
