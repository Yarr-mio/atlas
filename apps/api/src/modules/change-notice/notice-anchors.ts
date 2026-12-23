import { AnchorKind, type ChangeNoticeItem } from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';

interface NoticeAnchorIds {
  anchorIds: readonly string[];
}

/** 알림에 담은 anchor id → 지금 이름 · 코드. 지운 항목도 마지막 이름이 남는다 */
export type NoticeAnchors = ReadonlyMap<string, ChangeNoticeItem>;

export async function readNoticeAnchors(
  tenant: Pick<TenantClient, 'anchor'>,
  notices: readonly NoticeAnchorIds[],
): Promise<NoticeAnchors> {
  const ids = [...new Set(notices.flatMap(({ anchorIds }) => anchorIds))];
  if (ids.length === 0) {
    return new Map();
  }
  const rows = await tenant.anchor.findMany({
    where: { id: { in: ids } },
    select: { id: true, itemKey: true, code: true, label: true, kind: true },
  });
  return new Map(
    rows.flatMap(({ id, kind, ...item }) => {
      const planning = AnchorKind.safeParse(kind);
      return planning.success
        ? [[id, { ...item, kind: planning.data }] as const]
        : [];
    }),
  );
}

/** 알림 하나의 항목. 담은 순서대로 */
export function noticeItems(
  { anchorIds }: NoticeAnchorIds,
  anchors: NoticeAnchors,
): ChangeNoticeItem[] {
  return anchorIds.flatMap((id) => anchors.get(id) ?? []);
}
