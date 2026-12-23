import { Logger } from '@nestjs/common';
import { containingScreen } from '@polaris/doc-model';
import {
  AnchorKind,
  ContractKind,
  DevLinkItemKind,
  LinkKind,
  type LinkTargetRef,
  PlanningKind,
  type StoredAnchorKind,
} from '@polaris/schema';
import type { StoreTx } from '@/modules/document/document-store-steps.ts';
import type { ChangedItems } from '@/modules/change-notice/changed-items.ts';
import { readableContent } from '@/modules/version/state-content.ts';

const logger = new Logger('LinkedItems');

/** 태그 · 복원한 기획 문서 */
export interface NoticeDocument {
  id: string;
  projectId: string;
}

/** 알릴 FR · 화면 하나와 개발 담당 · 연결된 개발 문서(이은 엔드포인트 · 테이블이 든 공통 문서도, CD-21) */
export interface LinkedItem {
  anchorId: string;
  assigneeId: string | null;
  devDocIds: string[];
}

/** 살아 있는 엔드포인트 · 테이블 */
const LIVE_CONTRACT = {
  deleted: false,
  kind: { in: ContractKind.options },
} as const;

const DEV_DOC_LINKS = {
  where: {
    kind: LinkKind.enum.trace,
    OR: [{ targetDevDocId: { not: null } }, { target: LIVE_CONTRACT }],
  },
  select: {
    targetDevDocId: true,
    target: { select: { document: { select: { devDocId: true } } } },
  } as const,
};

const ANCHOR_SELECT = {
  id: true,
  kind: true,
  documentId: true,
  itemKey: true,
  assignee: { select: { userId: true } },
  outgoing: DEV_DOC_LINKS,
} as const;

const ELEMENT_KINDS: ReadonlySet<StoredAnchorKind> = new Set([
  AnchorKind.enum.screen_element,
  AnchorKind.enum.description_pin,
]);

function byDocument(refs: readonly LinkTargetRef[]): Map<string, string[]> {
  const keys = new Map<string, string[]>();
  for (const { documentId, itemKey } of refs) {
    keys.set(documentId, [...(keys.get(documentId) ?? []), itemKey]);
  }
  return keys;
}

/** 이 프로젝트의 살아 있는 문서에 든 살아 있는 항목들 */
async function liveAnchors(
  tx: StoreTx,
  projectId: string,
  refs: readonly LinkTargetRef[],
) {
  if (refs.length === 0) {
    return [];
  }
  return tx.anchor.findMany({
    where: {
      deleted: false,
      document: { projectId, deletedAt: null },
      OR: [...byDocument(refs)].map(([documentId, itemKeys]) => ({
        documentId,
        itemKey: { in: itemKeys },
      })),
    },
    orderBy: { id: 'asc' },
    select: ANCHOR_SELECT,
  });
}

type AnchorRow = Awaited<ReturnType<typeof liveAnchors>>[number];

/** 화면 안의 요소 · 설명에 이은 정책은 그 화면에 이은 것이다. 저장된 화면 설계에서 화면을 찾고, 읽을 수 없는 문서는 뺀다 */
async function screensOf(
  tx: StoreTx,
  elements: readonly AnchorRow[],
): Promise<LinkTargetRef[]> {
  const refs = elements.flatMap(({ documentId, itemKey }) =>
    documentId === null ? [] : [{ documentId, itemKey }],
  );
  const contents = await tx.documentContent.findMany({
    where: { documentId: { in: [...byDocument(refs).keys()] } },
    select: { documentId: true, state: true },
  });
  const keys = byDocument(refs);
  return contents.flatMap(({ documentId, state }) => {
    const content = readableContent(state, PlanningKind.enum.screens);
    if (!content) {
      logger.warn(
        `화면 설계 ${documentId}를 읽을 수 없어 이어진 화면을 뺍니다`,
      );
      return [];
    }
    return (keys.get(documentId) ?? []).flatMap((itemKey) => {
      const screen = containingScreen(content.items, itemKey);
      return screen === null ? [] : [{ documentId, itemKey: screen }];
    });
  });
}

function toLinkedItem(anchor: AnchorRow): LinkedItem {
  return {
    anchorId: anchor.id,
    assigneeId: anchor.assignee?.userId ?? null,
    devDocIds: anchor.outgoing.flatMap(
      ({ targetDevDocId, target }) =>
        targetDevDocId ?? target?.document?.devDocId ?? [],
    ),
  };
}

const isDevLinkItem = ({ kind }: AnchorRow) =>
  DevLinkItemKind.safeParse(kind).success;

/** 바뀐 정책에 이어진 다른 문서의 FR · 화면. 연결은 어느 쪽 문서에서 달았든 본다 */
async function policyItems(
  tx: StoreTx,
  document: NoticeDocument,
  { policyKeys, policyTargets }: ChangedItems,
): Promise<LinkedItem[]> {
  if (policyKeys.length === 0) {
    return [];
  }
  const incoming = await tx.link.findMany({
    where: {
      kind: LinkKind.enum.trace,
      target: { documentId: document.id, itemKey: { in: policyKeys } },
    },
    select: { source: { select: { documentId: true, itemKey: true } } },
  });
  const refs = [
    ...policyTargets,
    ...incoming.flatMap(({ source: { documentId, itemKey } }) =>
      documentId === null ? [] : [{ documentId, itemKey }],
    ),
  ];
  const anchors = await liveAnchors(tx, document.projectId, refs);
  const elements = anchors.filter(({ kind }) => ELEMENT_KINDS.has(kind));
  const screens = await liveAnchors(
    tx,
    document.projectId,
    await screensOf(tx, elements),
  );
  const items = [...anchors, ...screens].filter(isDevLinkItem);
  return [...new Map(items.map((item) => [item.id, item])).values()].map(
    toLinkedItem,
  );
}

/** 연결이 가리키는 살아 있는 엔드포인트 · 테이블 → 그 공통 문서. 키는 항목 id(문서끼리 겹치지 않는 UUID) */
async function contractDocs(
  tx: StoreTx,
  projectId: string,
  refs: readonly LinkTargetRef[],
): Promise<Map<string, string>> {
  if (refs.length === 0) {
    return new Map();
  }
  const rows = await tx.anchor.findMany({
    where: { ...LIVE_CONTRACT, document: { projectId }, OR: [...refs] },
    select: { itemKey: true, document: { select: { devDocId: true } } },
  });
  return new Map(
    rows.flatMap(({ itemKey, document }) =>
      document?.devDocId ? [[itemKey, document.devDocId] as const] : [],
    ),
  );
}

/** 이 문서의 바뀐 FR · 화면. 연결은 투영이 아니라 견준 문서에서 읽은 것을 쓴다. 지운 항목도 담당에게 알린다 */
async function ownItems(
  tx: StoreTx,
  document: NoticeDocument,
  { items }: ChangedItems,
): Promise<LinkedItem[]> {
  if (items.length === 0) {
    return [];
  }
  const anchors = await tx.anchor.findMany({
    where: {
      documentId: document.id,
      itemKey: { in: items.map(({ itemKey }) => itemKey) },
    },
    select: {
      id: true,
      itemKey: true,
      assignee: { select: { userId: true } },
    },
  });
  const byKey = new Map(anchors.map((anchor) => [anchor.itemKey, anchor]));
  const contracts = await contractDocs(
    tx,
    document.projectId,
    items.flatMap(({ itemRefs }) => itemRefs),
  );
  return items.flatMap(({ itemKey, devDocIds, itemRefs }) => {
    const anchor = byKey.get(itemKey);
    return anchor
      ? [
          {
            anchorId: anchor.id,
            assigneeId: anchor.assignee?.userId ?? null,
            devDocIds: [
              ...devDocIds,
              ...itemRefs.flatMap((ref) => contracts.get(ref.itemKey) ?? []),
            ],
          },
        ]
      : [];
  });
}

/** 바뀐 항목 → 알릴 FR · 화면과 그 담당 · 연결 문서 */
export async function linkedItems(
  tx: StoreTx,
  document: NoticeDocument,
  changed: ChangedItems,
): Promise<LinkedItem[]> {
  return [
    ...(await ownItems(tx, document, changed)),
    ...(await policyItems(tx, document, changed)),
  ];
}
