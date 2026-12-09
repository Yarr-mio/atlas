import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Database } from '@/infra/prisma/database.ts';
import { PrismaService } from '@/infra/prisma/prisma.service.ts';

/** docker-compose.yml과 같은 버전 */
const POSTGRES_IMAGE = 'postgres:17';
const API_ROOT = fileURLToPath(new URL('../..', import.meta.url));

export interface TestDatabase {
  databaseUrl: string;
  db: Database;
  prisma: PrismaService;
  stop(): Promise<void>;
}

function migrate(databaseUrl: string): void {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: API_ROOT,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'pipe',
  });
}

/** 통합 테스트용 Postgres 컨테이너를 띄우고 마이그레이션을 적용한다 (Docker 필요) */
export async function startTestDatabase(): Promise<TestDatabase> {
  const container: StartedPostgreSqlContainer = await new PostgreSqlContainer(
    POSTGRES_IMAGE,
  ).start();
  const databaseUrl = container.getConnectionUri();
  migrate(databaseUrl);
  const prisma = new PrismaService({ DATABASE_URL: databaseUrl });
  return {
    databaseUrl,
    db: new Database(prisma),
    prisma,
    async stop() {
      await prisma.$disconnect();
      await container.stop();
    },
  };
}
