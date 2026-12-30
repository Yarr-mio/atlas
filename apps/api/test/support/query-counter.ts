import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/infra/prisma/generated/client.ts';
import { PrismaService } from '@/infra/prisma/prisma.service.ts';

export interface QueryCounter {
  /** startAuthApp의 overrides에 넣으면 앱이 보낸 SQL을 센다 */
  override: { provide: unknown; useValue: unknown };
  /** run이 도는 동안 나간 SQL 수. 다른 요청과 동시에 재지 않는다 */
  during(run: () => Promise<unknown>): Promise<number>;
  stop(): Promise<void>;
}

/** 앱의 PrismaService를 대신해 SQL 수를 센다 */
export function startQueryCounter(databaseUrl: string): QueryCounter {
  const client = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
    log: [{ emit: 'event', level: 'query' }],
  });
  let total = 0;
  client.$on('query', () => {
    total += 1;
  });
  return {
    override: { provide: PrismaService, useValue: client },
    async during(run) {
      const before = total;
      await run();
      return total - before;
    },
    stop: () => client.$disconnect(),
  };
}
