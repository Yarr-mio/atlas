import { DAY_MS } from '@/common/time/durations.ts';
import type { TenantClient } from '@/infra/prisma/index.ts';

/** GitHub는 3일이 지난 배달을 다시 보내지 않는다. 넉넉히 남기고 지운다 */
const KEEP_DAYS = 7;

/**
 * 이 배달을 처음 받았으면 기록하고 true. 효과와 같은 트랜잭션에서 불러, 반영에 실패하면 기록도 함께 사라져
 * 다시 보낸 배달이 반영된다
 */
export async function claimDelivery(
  tx: Pick<TenantClient, 'gitHubDelivery'>,
  workspaceId: string,
  deliveryId: string,
): Promise<boolean> {
  const { count } = await tx.gitHubDelivery.createMany({
    data: [{ workspaceId, deliveryId }],
    skipDuplicates: true,
  });
  if (count === 0) {
    return false;
  }
  await tx.gitHubDelivery.deleteMany({
    where: { receivedAt: { lt: new Date(Date.now() - KEEP_DAYS * DAY_MS) } },
  });
  return true;
}
