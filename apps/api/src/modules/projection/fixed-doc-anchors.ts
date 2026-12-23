import { projectFixedDoc } from '@polaris/doc-model';
import type { FixedDevDocKind } from '@polaris/schema';
import type {
  StoreStepInput,
  StoreTx,
} from '@/modules/document/document-store-steps.ts';
import { syncAnchors } from '@/modules/projection/anchor-sync.ts';

interface NamedRow {
  id: string;
  itemKey: string;
  label: string;
  deleted: boolean;
  pendingNames: string[];
}

const NO_NAME = '';

/** 이름이 바뀐 항목의 옛 이름을 남긴다. 커밋 뒤 ItemLinkRenameStep이 링크를 고치고 지운다 */
async function keepOldNames(
  tx: StoreTx,
  before: readonly NamedRow[],
  names: ReadonlyMap<string, string>,
): Promise<void> {
  for (const { id, itemKey, label, pendingNames } of before) {
    const next = names.get(itemKey);
    if (next === undefined || next === label || label === NO_NAME) {
      continue;
    }
    const pending = [...new Set([...pendingNames, label])].filter(
      (name) => name !== next,
    );
    await tx.anchor.update({
      where: { id },
      data: { pendingNames: pending },
    });
  }
}

/**
 * 공통 고정 문서의 항목 → anchor(CM-4). 항목의 문서는 구조화 본문(document_id)이다.
 * 위키링크가 가리킬 이름이 생기거나 사라지거나 바뀌었으면 true
 */
export async function syncFixedDocAnchors(
  tx: StoreTx,
  { target, content }: StoreStepInput,
  kind: FixedDevDocKind,
): Promise<boolean> {
  const before = await tx.anchor.findMany({
    where: { documentId: target.documentId },
    select: {
      id: true,
      itemKey: true,
      label: true,
      deleted: true,
      pendingNames: true,
    },
  });
  const after = await syncAnchors(tx, target, projectFixedDoc(content, kind));
  const names = new Map(
    [...after.values()].map(({ itemKey, label }) => [itemKey, label]),
  );
  await keepOldNames(tx, before, names);
  const old = new Map(before.map((row) => [row.itemKey, row]));
  return [...after.values()].some((row) => {
    const previous = old.get(row.itemKey);
    return previous === undefined
      ? !row.deleted
      : previous.label !== row.label || previous.deleted !== row.deleted;
  });
}
