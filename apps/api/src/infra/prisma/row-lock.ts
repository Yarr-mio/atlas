import type { Prisma } from '@/infra/prisma/generated/client.ts';

/** 트랜잭션이 끝날 때까지 사용자 행을 잠가 같은 사용자의 쓰기를 차례로 세운다 */
export async function lockUser(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  userId: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "user" WHERE id = ${userId}::uuid FOR UPDATE`;
}
