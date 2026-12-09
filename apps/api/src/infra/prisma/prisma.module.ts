import { Global, Module } from '@nestjs/common';
import { Database } from '@/infra/prisma/database.ts';
import { PrismaService } from '@/infra/prisma/prisma.service.ts';

@Global()
@Module({
  providers: [PrismaService, Database],
  exports: [Database],
})
export class PrismaModule {}
