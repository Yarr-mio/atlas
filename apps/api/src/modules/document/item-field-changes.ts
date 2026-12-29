import { canonicalJson, readableBlocks } from '@polaris/doc-model';
import { POLICY_CELL_PREFIX, type PrdNode } from '@polaris/schema';
import {
  type FieldChange,
  filledText,
} from '@/modules/document/content-change.ts';
import { ITEM_FIELDS, type ItemField } from '@/modules/document/item-fields.ts';
import {
  isXmlBlocksWrapper,
  XML_BLOCKS_KEY,
} from '@/modules/document/ydoc-item-snapshot.ts';

export type ItemFields = Readonly<Record<string, unknown>>;

/** 다른 항목의 id → 보이는 이름 */
export type NameOf = (itemId: string) => string;

const POINT_SEPARATOR = ' ';

interface Point {
  readonly x: number;
  readonly y: number;
}

const idAsIs: NameOf = (itemId) => itemId;

function fieldOf(type: unknown, key: string, nameOf: NameOf): ItemField {
  if (key.startsWith(POLICY_CELL_PREFIX)) {
    return {
      label: nameOf(key.slice(POLICY_CELL_PREFIX.length)),
      isContent: true,
    };
  }
  return ITEM_FIELDS[String(type)]?.[key] ?? { label: key };
}

function objectText(value: object): string | null {
  if (isXmlBlocksWrapper(value)) {
    return readableBlocks(value[XML_BLOCKS_KEY] as PrdNode[]);
  }
  // 선이 지나는 점. 문서에는 "x,y x,y"로 저장된다
  return Array.isArray(value)
    ? (value as Point[]).map(({ x, y }) => `${x},${y}`).join(POINT_SEPARATOR)
    : canonicalJson(value);
}

/** 칸 값 → 글. 빈 칸이면 null */
function valueText(
  value: unknown,
  { names, isRef, nullName }: ItemField,
  nameOf: NameOf,
): string | null {
  switch (typeof value) {
    case 'string':
      return isRef ? nameOf(value) : filledText(names?.[value] ?? value);
    case 'number':
    case 'boolean':
      return String(value);
    case 'object':
      return value === null ? (nullName ?? null) : objectText(value);
    default:
      return null;
  }
}

/** 항목 하나의 전 · 후 칸을 견준다. 한쪽에만 있는 칸은 다른 쪽이 빈 것으로 본다 */
export function itemFieldChanges(
  type: unknown,
  { before, after }: { before: ItemFields; after: ItemFields },
  nameOf: NameOf = idAsIs,
): FieldChange[] {
  const known = Object.keys(ITEM_FIELDS[String(type)] ?? {});
  const used = new Set([...Object.keys(before), ...Object.keys(after)]);
  const keys = [
    ...known.filter((key) => used.has(key)),
    ...[...used].filter((key) => !known.includes(key)),
  ];
  return keys.map((key) => {
    const field = fieldOf(type, key, nameOf);
    return {
      label: field.label,
      before: valueText(before[key], field, nameOf),
      after: valueText(after[key], field, nameOf),
      isProperty: field.isContent !== true,
    };
  });
}
