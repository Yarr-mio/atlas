import { hasSecret, type SetCellPrefix } from '@polaris/schema';
import type * as Y from 'yjs';
import {
  deleteItem,
  insertItem,
  type ItemPlacement,
  liveItem,
  moveItem,
} from './commands.ts';
import type { CellsSchema } from './fixed-doc-items.ts';
import { textWithoutNul } from './nul-text.ts';
import {
  type ItemFields,
  type ItemMap,
  itemsOf,
  type ItemValue,
} from './structure.ts';

const TYPE = 'type';
const PARENT = 'parent';

/**
 * 고정 문서 명령의 결과. 거부하면 문서를 바꾸지 않는다.
 * duplicate는 겹치는 기존 항목(existing)으로 옮겨 갈 수 있게 알려 준다(AC-CM-03)
 */
export type FixedDocEdit =
  | { readonly ok: true; readonly id: string }
  | {
      readonly ok: false;
      readonly reason: 'duplicate';
      readonly existing: string;
    }
  | {
      readonly ok: false;
      readonly reason: 'invalid';
      readonly fields: readonly string[];
    }
  | { readonly ok: false; readonly reason: 'missing' };

/** 항목 종류 하나의 규칙 */
export interface FixedItemSpec<Cells> {
  readonly type: string;
  readonly cells: CellsSchema<Cells>;
  /** 딸린 항목이면 부모가 될 수 있는 종류. 없거나 지운 부모에는 만들지 않는다 */
  readonly parents?: readonly string[];
  /** 겹치면 안 되는 이름. 부모가 있으면 그 부모 안에서만 겹침을 본다 */
  readonly nameOf?: (cells: Cells) => string;
  /** 비밀이 든 글을 넣는 칸을 거부한다(아키텍처 개요 · 환경 · 배포, AC-CM-07) */
  readonly refusesSecrets?: boolean;
}

export interface AddOptions extends ItemPlacement {
  /** 같은 트랜잭션에서 더 쓸 것(캔버스 위치 등). ⌘Z 한 번에 묶인다 */
  readonly also?: (id: string) => void;
}

const MISSING: FixedDocEdit = { ok: false, reason: 'missing' };
const done = (id: string): FixedDocEdit => ({ ok: true, id });

function invalid(paths: readonly (readonly PropertyKey[])[]): FixedDocEdit {
  const fields = [...new Set(paths.map((path) => String(path[0] ?? TYPE)))];
  return { ok: false, reason: 'invalid', fields };
}

/** 넘긴 칸 가운데 비밀이 든 칸 이름들 */
function secretFields<Cells>(
  { refusesSecrets }: FixedItemSpec<Cells>,
  input: object,
): string[] {
  return refusesSecrets
    ? Object.entries(input)
        .filter(
          ([, value]) =>
            typeof value === 'string' && hasSecret(textWithoutNul(value)),
        )
        .map(([key]) => key)
    : [];
}

function typedItem(doc: Y.Doc, id: string, type: string): ItemMap | undefined {
  const item = liveItem(doc, id);
  return item?.get(TYPE) === type ? item : undefined;
}

/** 부모까지 살아 있는지. 부모가 지워진 항목은 없는 것으로 본다 */
function isReachable(doc: Y.Doc, item: ItemMap): boolean {
  const parent = item.get(PARENT);
  if (typeof parent !== 'string') {
    return true;
  }
  const above = liveItem(doc, parent);
  return above !== undefined && isReachable(doc, above);
}

/** 같은 이름을 쓰는 다른 살아 있는 항목의 id */
function sameName<Cells>(
  doc: Y.Doc,
  spec: FixedItemSpec<Cells>,
  cells: Cells,
  self?: string,
): string | undefined {
  const { nameOf } = spec;
  if (!nameOf) {
    return undefined;
  }
  const name = nameOf(cells);
  const parent = (cells as Partial<Record<typeof PARENT, unknown>>)[PARENT];
  for (const id of itemsOf(doc).keys()) {
    const item = id === self ? undefined : typedItem(doc, id, spec.type);
    if (!item || item.get(PARENT) !== parent || !isReachable(doc, item)) {
      continue;
    }
    const other = spec.cells.safeParse(item.toJSON());
    if (other.success && nameOf(other.data) === name) {
      return id;
    }
  }
  return undefined;
}

function hasParent<Cells>(
  doc: Y.Doc,
  { parents }: FixedItemSpec<Cells>,
  cells: Cells,
): boolean {
  if (!parents) {
    return true;
  }
  const parent = (cells as Partial<Record<typeof PARENT, unknown>>)[PARENT];
  const above = typeof parent === 'string' ? liveItem(doc, parent) : undefined;
  return (
    above !== undefined &&
    parents.includes(String(above.get(TYPE))) &&
    isReachable(doc, above)
  );
}

/** 새 항목. 모양이 어긋나거나 이름이 겹치거나 부모가 없으면 거부한다 */
function addItem<Cells>(
  spec: FixedItemSpec<Cells>,
  doc: Y.Doc,
  input: unknown,
  { after, also, origin }: AddOptions & { origin: unknown },
): FixedDocEdit {
  const parsed = spec.cells.safeParse(input);
  if (!parsed.success) {
    return invalid(parsed.error.issues.map((issue) => issue.path));
  }
  const secrets = secretFields(spec, parsed.data as object);
  if (secrets.length > 0) {
    return invalid(secrets.map((key) => [key]));
  }
  if (!hasParent(doc, spec, parsed.data)) {
    return MISSING;
  }
  const existing = sameName(doc, spec, parsed.data);
  if (existing !== undefined) {
    return { ok: false, reason: 'duplicate', existing };
  }
  const id = crypto.randomUUID();
  const fields = { type: spec.type, ...(parsed.data as ItemFields) };
  doc.transact(() => {
    insertItem(doc, { id, fields, ...(after === undefined ? {} : { after }) });
    also?.(id);
  }, origin);
  return done(id);
}

/** 넘긴 칸만 고친다. 이름이 바뀔 때만 겹침을 본다(이미 겹친 항목도 다른 칸은 고칠 수 있다) */
function updateItem<Cells>(
  spec: FixedItemSpec<Cells>,
  doc: Y.Doc,
  id: string,
  { patch, origin }: { patch: object; origin: unknown },
): FixedDocEdit {
  const item = typedItem(doc, id, spec.type);
  if (!item || !isReachable(doc, item)) {
    return MISSING;
  }
  const before = spec.cells.safeParse(item.toJSON());
  const after = spec.cells.safeParse({ ...item.toJSON(), ...patch });
  if (!after.success) {
    return invalid(after.error.issues.map((issue) => issue.path));
  }
  const secrets = secretFields(spec, patch);
  if (secrets.length > 0) {
    return invalid(secrets.map((key) => [key]));
  }
  const renamed =
    !before.success || spec.nameOf?.(before.data) !== spec.nameOf?.(after.data);
  const existing = renamed ? sameName(doc, spec, after.data, id) : undefined;
  if (existing !== undefined) {
    return { ok: false, reason: 'duplicate', existing };
  }
  const cells = after.data as Record<string, ItemValue>;
  doc.transact(() => {
    for (const key of Object.keys(patch)) {
      const value = cells[key];
      if (value !== undefined && value !== item.get(key)) {
        item.set(key, value);
      }
    }
  }, origin);
  return done(id);
}

/** 항목 종류 하나의 추가 · 수정 명령 */
export interface FixedItemCommands<Input> {
  add: (
    doc: Y.Doc,
    input: Input,
    options?: AddOptions,
    origin?: unknown,
  ) => FixedDocEdit;
  /** 부모는 바꿀 수 없다 */
  update: (
    doc: Y.Doc,
    id: string,
    patch: Partial<Omit<Input, typeof PARENT>>,
    origin?: unknown,
  ) => FixedDocEdit;
}

export function fixedItemCommands<Cells, Input>(
  spec: FixedItemSpec<Cells> & {
    readonly cells: { readonly _zod: { readonly input: Input } };
  },
): FixedItemCommands<Input> {
  return {
    add: (doc, input, options, origin) =>
      addItem(spec, doc, input, { ...options, origin }),
    update: (doc, id, patch, origin) =>
      updateItem(spec, doc, id, { patch, origin }),
  };
}

/** 고르기 칸(태그 · 에러 코드 · 담당)에 값을 더하거나 뺀다 */
export function setFixedMember(
  doc: Y.Doc,
  id: string,
  member: { prefix: SetCellPrefix; value: string; on: boolean },
  origin?: unknown,
): boolean {
  const item = liveItem(doc, id);
  const key = `${member.prefix}${member.value}`;
  if (!item || member.value === '' || (item.get(key) === true) === member.on) {
    return false;
  }
  doc.transact(() => item.set(key, member.on), origin);
  return true;
}

/** 지우기 · 순서는 종류와 상관없이 같다. 딸린 항목 · 관계선은 부모가 지워지면 함께 숨고 되돌리면 함께 돌아온다 */
export const deleteFixedItem: typeof deleteItem = deleteItem;
export const moveFixedItem: typeof moveItem = moveItem;
