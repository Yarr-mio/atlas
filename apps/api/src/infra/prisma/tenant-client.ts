import type { PrismaClient } from '@/infra/prisma/generated/client.ts';
import { scopeArgs } from '@/infra/prisma/tenant-scope.ts';

/** actor의 워크스페이스로 범위를 고정한 클라이언트. $transaction 안에서도 범위가 유지된다 */
export function scopeToWorkspace(client: PrismaClient, workspaceId: string) {
  return client.$extends({
    name: 'tenant-scope',
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          return query(scopeArgs(model, operation, args, workspaceId));
        },
      },
    },
  });
}

export type TenantClient = ReturnType<typeof scopeToWorkspace>;
