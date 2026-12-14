import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** docker-compose.yml과 같은 버전 */
const POSTGRES_IMAGE = 'postgres:17';
/** 마이그레이션을 적용해 두고 테스트 파일마다 복제하는 데이터베이스 */
const TEMPLATE_DATABASE = 'polaris_template';
/** CREATE DATABASE를 실행할 관리용 데이터베이스 */
const ADMIN_DATABASE = 'postgres';
/** 테스트 파일이 동시에 열어 두는 연결(파일마다 Prisma 풀 여러 개)이 기본값 100을 넘지 않게 */
const MAX_CONNECTIONS = 300;
const API_ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** 테스트 파일이 inject로 받는 공유 Postgres 정보 */
export interface TestPostgres {
  adminUrl: string;
  templateDatabase: string;
}

export interface PostgresContainer {
  postgres: TestPostgres;
  stop(): Promise<void>;
}

function migrate(databaseUrl: string): void {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    cwd: API_ROOT,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'pipe',
  });
}

/** 테스트 실행 전체가 함께 쓰는 Postgres 컨테이너를 띄우고 템플릿 DB에 마이그레이션을 적용한다 (Docker 필요) */
export async function startPostgresContainer(): Promise<PostgresContainer> {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE)
    .withDatabase(TEMPLATE_DATABASE)
    .withCommand(['postgres', '-c', `max_connections=${MAX_CONNECTIONS}`])
    .start();
  migrate(container.getConnectionUri());
  const adminUrl = new URL(container.getConnectionUri());
  adminUrl.pathname = `/${ADMIN_DATABASE}`;
  return {
    postgres: {
      adminUrl: adminUrl.toString(),
      templateDatabase: TEMPLATE_DATABASE,
    },
    async stop() {
      await container.stop();
    },
  };
}
