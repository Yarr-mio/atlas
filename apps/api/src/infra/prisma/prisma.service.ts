import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { ENV } from '@/common/env/env.module.ts';
import type { Env } from '@/common/env/env.ts';
import { PrismaClient } from '@/infra/prisma/generated/client.ts';

const DEFAULT_POOL_MAX = 8;

/** 테넌트 범위가 없는 원본 클라이언트. infra 밖에서는 Database를 쓴다 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(ENV) env: Pick<Env, 'DATABASE_URL'>) {
    super({
      adapter: new PrismaPg({
        connectionString: env.DATABASE_URL,
        max: DEFAULT_POOL_MAX,
      }),
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
