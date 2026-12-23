import type { InboxItem } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import { readNoticeAnchors } from '@/modules/change-notice/notice-anchors.ts';
import {
  type InboxItemRow,
  toInboxItem,
} from '@/modules/inbox/inbox-item-view.ts';

/** 받은함 행 → API 항목. 기획 변경에 담긴 FR · 화면 이름은 한 번에 읽는다 */
export async function toInboxItems(
  tenant: Pick<TenantClient, 'anchor'>,
  rows: readonly InboxItemRow[],
): Promise<InboxItem[]> {
  const anchors = await readNoticeAnchors(
    tenant,
    rows.flatMap(({ changeNotice }) => changeNotice ?? []),
  );
  return rows.map((row) => toInboxItem(row, anchors));
}
