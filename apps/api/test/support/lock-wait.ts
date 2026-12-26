import { expect } from 'vitest';
import type { TestDatabase } from './test-database.ts';

/** 트랜잭션 제한(5초)보다 짧게 */
const LOCK_WAIT_TIMEOUT_MS = 4_000;

/** 이 테스트 DB에서 다른 트랜잭션이 잡은 행 잠금을 기다리는 질의가 생길 때까지 기다린다 */
export function untilLockWaited(testDb: TestDatabase): Promise<void> {
  return untilLockWaiters(testDb, 1);
}

/** 이 테스트 DB에서 행 잠금을 기다리는 질의가 count개 이상일 때까지 기다린다. 동시 요청이 실제로 겹쳤는지 확인한다 */
export async function untilLockWaiters(
  { prisma }: TestDatabase,
  count: number,
): Promise<void> {
  await expect
    .poll(
      async () => {
        // eslint-disable-next-line no-restricted-syntax -- DB 상태(pg_stat_activity)만 읽어 테넌트 데이터를 거치지 않는다
        const rows = await prisma.$queryRaw<{ pid: number }[]>`
          SELECT pid FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock'`;
        return rows.length;
      },
      { timeout: LOCK_WAIT_TIMEOUT_MS },
    )
    .toBeGreaterThanOrEqual(count);
}
