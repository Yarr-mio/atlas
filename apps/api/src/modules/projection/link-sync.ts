import type { LinkProjection } from '@polaris/doc-model';
import { LinkOrigin } from '@polaris/schema';
import type { Link } from '@/infra/prisma/index.ts';
import type { StoreTx } from '@/modules/document/document-store-steps.ts';
import type {
  AnchorRow,
  DocumentRef,
} from '@/modules/projection/anchor-sync.ts';
import { initialAcknowledgedMark } from '@/modules/projection/link-status.ts';
import { diffRows, rowsByKey } from '@/modules/projection/row-diff.ts';

type TargetKey = `${string}:${string}`;

function targetKey(documentId: string, itemKey: string): TargetKey {
  return `${documentId}:${itemKey}`;
}

/**
 * 링크 대상 (문서, 항목) → anchor. 테넌트 범위 클라이언트로 찾으므로
 * 다른 팀 문서의 anchor는 찾지 못한다(대상 없음 = 끊긴 링크, ADR-009)
 */
async function resolveTargets(
  tx: StoreTx,
  documentId: string,
  links: readonly LinkProjection[],
  ownAnchors: ReadonlyMap<string, AnchorRow>,
): Promise<Map<TargetKey, AnchorRow>> {
  const resolved = new Map<TargetKey, AnchorRow>();
  for (const anchor of ownAnchors.values()) {
    resolved.set(targetKey(documentId, anchor.itemKey), anchor);
  }
  const external = links
    .filter((link) => link.targetDocument !== documentId)
    .map((link) => ({
      documentId: link.targetDocument,
      itemKey: link.targetItem,
    }));
  if (external.length === 0) {
    return resolved;
  }
  const rows = await tx.anchor.findMany({
    where: { OR: external },
    select: {
      id: true,
      documentId: true,
      itemKey: true,
      kind: true,
      label: true,
      contentHash: true,
      reviewMark: true,
      deleted: true,
    },
  });
  for (const { documentId: target, ...row } of rows) {
    resolved.set(targetKey(target, row.itemKey), row);
  }
  return resolved;
}

type LinkRowData = Pick<
  Link,
  | 'linkKey'
  | 'sourceAnchorId'
  | 'targetAnchorId'
  | 'targetLabel'
  | 'kind'
  | 'acknowledgedHash'
  | 'acknowledgedMark'
>;

/** 확인값: Y.Doc 값 → 같은 대상의 이전 투영값 → 처음 투영할 때의 대상 해시 */
function acknowledgedHashOf(
  link: LinkProjection,
  target: AnchorRow | null,
  old: Link | undefined,
): string | null {
  if (link.acknowledgedHash !== undefined) {
    return link.acknowledgedHash;
  }
  if (old?.acknowledgedHash != null && old.targetAnchorId === target?.id) {
    return old.acknowledgedHash;
  }
  return target?.contentHash ?? null;
}

/** "바뀜" 확인값(TR-7 ②): 같은 대상의 이전 투영값 → 처음 투영할 때의 정책 행 덮어쓰기 표시 */
function acknowledgedMarkOf(
  source: AnchorRow,
  target: AnchorRow | null,
  old: Link | undefined,
): string | null {
  if (old && old.targetAnchorId === target?.id) {
    return old.acknowledgedMark;
  }
  return initialAcknowledgedMark(source, target);
}

function linkRow(
  link: LinkProjection,
  source: AnchorRow,
  target: AnchorRow | null,
  old: Link | undefined,
): LinkRowData {
  return {
    linkKey: link.linkKey,
    sourceAnchorId: source.id,
    targetAnchorId: target?.id ?? null,
    targetLabel: target?.label ?? old?.targetLabel ?? '',
    kind: link.kind,
    acknowledgedHash: acknowledgedHashOf(link, target, old),
    acknowledgedMark: acknowledgedMarkOf(source, target, old),
  };
}

/** link_key로 맞춰 더하고 · 바뀐 것만 고치고 · 사라진 것을 지운다 */
async function writeLinks(
  tx: StoreTx,
  workspaceId: string,
  before: ReadonlyMap<string, Link>,
  rows: readonly LinkRowData[],
): Promise<void> {
  const { created, changed, gone } = diffRows(
    before,
    rows,
    (row) => row.linkKey,
  );
  if (created.length > 0) {
    await tx.link.createMany({
      data: created.map((row) => ({
        workspaceId,
        origin: LinkOrigin.enum.document,
        ...row,
      })),
    });
  }
  for (const { id, row } of changed) {
    await tx.link.update({ where: { id }, data: row });
  }
  if (gone.length > 0) {
    await tx.link.deleteMany({
      where: { id: { in: gone.map((row) => row.id) } },
    });
  }
}

/**
 * 문서 출발 링크 → link 투영(S-2). 출발 항목이 없는 링크는 투영하지 않는다.
 * 대상을 찾지 못하면 target_anchor_id 없이(끊김) 둔다
 */
export async function syncLinks(
  tx: StoreTx,
  { workspaceId, documentId }: DocumentRef,
  links: readonly LinkProjection[],
  ownAnchors: ReadonlyMap<string, AnchorRow>,
): Promise<void> {
  const existing = await tx.link.findMany({
    where: {
      origin: LinkOrigin.enum.document,
      sourceAnchorId: { in: [...ownAnchors.values()].map((a) => a.id) },
    },
  });
  const before = rowsByKey(existing, (row) => row.linkKey);
  const targets = await resolveTargets(tx, documentId, links, ownAnchors);
  const rows = links.flatMap((link) => {
    const source = ownAnchors.get(link.source);
    const target =
      targets.get(targetKey(link.targetDocument, link.targetItem)) ?? null;
    return source
      ? [linkRow(link, source, target, before.get(link.linkKey))]
      : [];
  });
  await writeLinks(tx, workspaceId, before, rows);
}
