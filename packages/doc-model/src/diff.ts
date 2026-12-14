import {
  type DocItem,
  type DocumentContent,
  type ItemChange,
  ItemChangeKind,
} from '@polaris/schema';
import { anchorNameOf, canonicalJson, contentFields } from './projection.ts';

const NO_FIELDS: readonly string[] = [];

/** 값이 다른 칸(순서 · 삭제 제외). 칸이 생기거나 없어져도 바뀐 것으로 본다 */
function changedFields(before: DocItem, after: DocItem): string[] {
  const a = contentFields(before);
  const b = contentFields(after);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter((key) => canonicalJson(a[key]) !== canonicalJson(b[key]))
    .sort();
}

function kindOf(
  before: DocItem | undefined,
  after: DocItem,
  fields: readonly string[],
): ItemChangeKind | null {
  const wasDeleted = before?.deleted === true;
  const isDeleted = after.deleted === true;
  if (!before) {
    return isDeleted ? null : ItemChangeKind.enum.added;
  }
  if (wasDeleted !== isDeleted) {
    return isDeleted
      ? ItemChangeKind.enum.deleted
      : ItemChangeKind.enum.restored;
  }
  if (isDeleted) {
    return null;
  }
  if (fields.length > 0) {
    return ItemChangeKind.enum.updated;
  }
  return before.pos === after.pos ? null : ItemChangeKind.enum.moved;
}

function changeOf(
  itemKey: string,
  kind: ItemChangeKind,
  item: DocItem,
  fields: readonly string[],
): ItemChange {
  return { itemKey, kind, ...anchorNameOf(item), fields: [...fields] };
}

/**
 * 직전 저장 JSON → 이번 JSON의 항목(anchor) 단위 변화(L2 요약).
 * 처음 저장(before 없음)이면 살아 있는 항목이 모두 added다
 */
export function diffItems(
  before: DocumentContent | null,
  after: DocumentContent,
): ItemChange[] {
  const previous = before?.items ?? {};
  const changes: ItemChange[] = [];
  for (const [itemKey, item] of Object.entries(after.items)) {
    const old = previous[itemKey];
    const fields = old ? changedFields(old, item) : NO_FIELDS;
    const kind = kindOf(old, item, fields);
    if (kind) {
      changes.push(
        changeOf(
          itemKey,
          kind,
          item,
          kind === ItemChangeKind.enum.updated ? fields : NO_FIELDS,
        ),
      );
    }
  }
  for (const [itemKey, item] of Object.entries(previous)) {
    if (!(itemKey in after.items) && item.deleted !== true) {
      changes.push(
        changeOf(itemKey, ItemChangeKind.enum.deleted, item, NO_FIELDS),
      );
    }
  }
  return changes;
}
