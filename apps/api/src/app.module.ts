import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { EnvModule } from '@/common/env/env.module.ts';
import { ProblemFilter } from '@/common/errors/problem.filter.ts';
import { LoggingModule } from '@/common/logging/logging.module.ts';
import { PrismaModule } from '@/infra/prisma/index.ts';

@Module({
  imports: [EnvModule, LoggingModule, PrismaModule],
  providers: [{ provide: APP_FILTER, useClass: ProblemFilter }],
})
export class AppModule {}
