import { randomUUID } from 'node:crypto';
import { inject } from 'vitest';
import { Database } from '@/infra/prisma/database.ts';
import { PrismaService } from '@/infra/prisma/prisma.service.ts';

export interface TestDatabase {
  databaseUrl: string;
  db: Database;
  prisma: PrismaService;
  stop(): Promise<void>;
}

async function runDdl(admin: PrismaService, statement: string): Promise<void> {
  // eslint-disable-next-line no-restricted-syntax -- 테스트 DB 수명 관리(CREATE · DROP DATABASE)라 테넌트 데이터를 거치지 않는다
  await admin.$executeRawUnsafe(statement);
}

/** 테스트 파일 전용 데이터베이스를 공유 컨테이너의 마이그레이션된 템플릿에서 복제한다 (globalSetup 필요) */
export async function startTestDatabase(): Promise<TestDatabase> {
  const { adminUrl, templateDatabase } = inject('testPostgres');
  const name = `test_${randomUUID().replaceAll('-', '')}`;
  const admin = new PrismaService({ DATABASE_URL: adminUrl });
  await runDdl(
    admin,
    `CREATE DATABASE "${name}" TEMPLATE "${templateDatabase}"`,
  );
  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  const databaseUrl = url.toString();
  const prisma = new PrismaService({ DATABASE_URL: databaseUrl });
  return {
    databaseUrl,
    db: new Database(prisma),
    prisma,
    async stop() {
      await prisma.$disconnect();
      await runDdl(admin, `DROP DATABASE "${name}" WITH (FORCE)`);
      await admin.$disconnect();
    },
  };
}
