import {
  AnchorKind,
  type ChangeNoticeItem,
  ContractKind,
  type ContractTarget,
  LinkKind,
} from '@polaris/schema';
import type { TenantClient } from '@/infra/prisma/index.ts';
import {
  CONTRACT_SELECT,
  type ContractRow,
  toContractTarget,
} from '@/modules/link-target/contract-target-view.ts';

/** 이은 엔드포인트 · 테이블(CD-21). 지운 것은 뺀다 */
const CONTRACT_LINKS = {
  where: {
    kind: LinkKind.enum.trace,
    target: { kind: { in: ContractKind.options }, deleted: false },
  },
  orderBy: { id: 'asc' },
  select: { target: { select: CONTRACT_SELECT } },
} as const;

/** 두 사람이 동시에 달아 겹친 연결은 한 번만 */
function contractsOf(
  links: readonly { target: ContractRow | null }[],
): ContractTarget[] {
  const targets = links.flatMap(
    ({ target }) => (target && toContractTarget(target)) ?? [],
  );
  return [...new Map(targets.map((item) => [item.itemKey, item])).values()];
}

interface NoticeAnchorIds {
  anchorIds: readonly string[];
}

/** 알림에 담은 anchor id → 지금 이름 · 코드 · 이은 엔드포인트 · 테이블. 지운 항목도 마지막 이름이 남는다 */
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
    select: {
      id: true,
      itemKey: true,
      code: true,
      label: true,
      kind: true,
      outgoing: CONTRACT_LINKS,
    },
  });
  return new Map(
    rows.flatMap(({ id, kind, outgoing, ...item }) => {
      const planning = AnchorKind.safeParse(kind);
      return planning.success
        ? [
            [
              id,
              {
                ...item,
                kind: planning.data,
                contracts: contractsOf(outgoing),
              },
            ] as const,
          ]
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
