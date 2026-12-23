import {
  ApiItemType,
  ApiSchemaCells,
  EndpointCells,
  ErrorCodeCells,
  FieldCells,
  ParamCells,
  ResponseCells,
  SetCellPrefix,
} from '@polaris/schema';
import type * as Y from 'yjs';
import { added, deleted, type SpecChange } from './api-spec-diff.ts';
import { specChanges } from './api-spec-import-plan.ts';
import {
  SCHEMA_REF_CELLS,
  type SpecNode,
  type SpecNodes,
  specNodesOf,
} from './api-spec-nodes.ts';
import { selectApiSpec } from './api-spec-view.ts';
import {
  appendItems,
  deleteItem,
  type InsertItemInput,
  liveItem,
  updateItem,
} from './commands.ts';
import type { CellsSchema } from './fixed-doc-items.ts';
import type { ItemFields, ItemValue } from './structure.ts';

const CELLS: Readonly<Record<ApiItemType, CellsSchema<object>>> = {
  endpoint: EndpointCells,
  schema: ApiSchemaCells,
  error_code: ErrorCodeCells,
  param: ParamCells,
  response: ResponseCells,
  field: FieldCells,
};

/** 이름 → 항목 id. 이번에 새로 만들 항목까지 */
interface Names {
  readonly schemas: ReadonlyMap<string, string>;
  readonly errors: ReadonlyMap<string, string>;
}

function idsByName(
  stored: readonly SpecNode[],
  changes: readonly SpecChange[],
): Map<string, string> {
  const ids = new Map<string, string>();
  for (const { key, id } of stored) {
    if (id !== undefined && !ids.has(key)) {
      ids.set(key, id);
    }
  }
  for (const { kind, node } of changes) {
    if (kind === added) {
      ids.set(node.key, crypto.randomUUID());
    }
  }
  return ids;
}

/** 이름으로 담긴 참조를 id로 바꾼다. 파일이 말하지 않은 칸은 뺀다 */
function resolvedCells(
  cells: SpecNode['cells'],
  { schemas }: Names,
): Record<string, ItemValue> {
  return Object.fromEntries(
    Object.entries(cells).flatMap(([key, value]) => {
      if (value === undefined) {
        return [];
      }
      const isRef = SCHEMA_REF_CELLS.has(key) && typeof value === 'string';
      return [[key, isRef ? (schemas.get(value) ?? null) : value]];
    }),
  );
}

function memberKey(
  { prefix, value }: { prefix: SetCellPrefix; value: string },
  { errors }: Names,
): string | undefined {
  const target = prefix === SetCellPrefix.Error ? errors.get(value) : value;
  return target === undefined ? undefined : `${prefix}${target}`;
}

/** 저장 검증(S-6)을 통과할 칸만 쓴다. 어긋난 항목 하나가 문서 전체의 저장을 막기 때문이다 */
function checked(type: ApiItemType, cells: object): ItemFields {
  const parsed = CELLS[type].safeParse(cells);
  if (!parsed.success) {
    const paths = parsed.error.issues.map(({ path }) => path.join('.'));
    throw new Error(`가져온 ${type} 칸이 어긋남: ${paths.join(', ')}`);
  }
  return parsed.data as ItemFields;
}

/** 새 항목과 딸린 항목들. 부모가 앞에 온다 */
function insertsOf(
  node: SpecNode,
  names: Names,
  place: { id?: string | undefined; parent?: string },
): InsertItemInput[] {
  const id = place.id ?? crypto.randomUUID();
  const parent = place.parent === undefined ? {} : { parent: place.parent };
  const cells = checked(node.type, {
    ...resolvedCells(node.cells, names),
    ...parent,
  });
  const members = Object.entries(node.members ?? {}).flatMap(
    ([prefix, values]) =>
      values.flatMap(
        (value) =>
          memberKey({ prefix: prefix as SetCellPrefix, value }, names) ?? [],
      ),
  );
  const fields = {
    type: node.type,
    ...cells,
    ...Object.fromEntries(members.map((key) => [key, true])),
  };
  return [
    { id, fields },
    ...Object.values(node.children ?? {}).flatMap((children) =>
      children.flatMap((child) => insertsOf(child, names, { parent: id })),
    ),
  ];
}

interface Writes {
  readonly inserts: InsertItemInput[];
  readonly updates: { readonly id: string; readonly fields: ItemFields }[];
  readonly deletes: string[];
}

function patchOf(
  doc: Y.Doc,
  change: Extract<SpecChange, { cells: readonly string[] }>,
  names: Names,
): ItemFields {
  const next = resolvedCells(change.node.cells, names);
  const cells = Object.fromEntries(
    change.cells.map((key) => [key, next[key] ?? null]),
  );
  checked(change.node.type, {
    ...liveItem(doc, change.id)?.toJSON(),
    ...cells,
  });
  const members = change.members.flatMap(({ on, ...member }) => {
    const key = memberKey(member, names);
    return key === undefined ? [] : [[key, on] as const];
  });
  return { ...cells, ...Object.fromEntries(members) };
}

/** 쓸 것을 모두 계산하고 검사한 뒤에만 문서를 건드린다 */
function collectWrites(
  doc: Y.Doc,
  changes: readonly SpecChange[],
  names: Names,
  parent?: string,
): Writes {
  const writes: Writes = { inserts: [], updates: [], deletes: [] };
  const catalogs: Partial<Record<ApiItemType, ReadonlyMap<string, string>>> = {
    schema: names.schemas,
    error_code: names.errors,
  };
  for (const change of changes) {
    const { node } = change;
    if (change.kind === added) {
      const id = catalogs[node.type]?.get(node.key);
      const place = parent === undefined ? { id } : { parent };
      writes.inserts.push(...insertsOf(node, names, place));
    } else if (change.kind === deleted) {
      writes.deletes.push(change.id);
    } else {
      const fields = patchOf(doc, change, names);
      if (Object.keys(fields).length > 0) {
        writes.updates.push({ id: change.id, fields });
      }
      const inner = collectWrites(doc, change.children, names, change.id);
      writes.inserts.push(...inner.inserts);
      writes.updates.push(...inner.updates);
      writes.deletes.push(...inner.deletes);
    }
  }
  return writes;
}

export interface ApiImportOptions {
  /** 지울 수 있는 항목(미리보기를 열 때의 liveItemIds). 없으면 지금 있는 것 모두 */
  readonly known?: ReadonlySet<string> | undefined;
  readonly origin?: unknown;
}

/**
 * 파일의 명세를 문서에 반영한다(CM-9). 이름이 같은 항목은 id를 그대로 두고(AC-CM-08) 바뀐 칸만 쓴다.
 * 트랜잭션 하나라 ⌘Z 한 번에 돌아온다. 미리보기 뒤에 팀원이 고친 것까지 지금 문서로 다시 견준다
 */
export function importApiSpec(
  doc: Y.Doc,
  draft: SpecNodes,
  { known, origin }: ApiImportOptions = {},
): void {
  const changes = specChanges(doc, draft, known);
  const stored = specNodesOf(selectApiSpec(doc));
  const names: Names = {
    schemas: idsByName(stored.schema, changes.schema),
    errors: idsByName(stored.error_code, changes.error_code),
  };
  const { inserts, updates, deletes } = collectWrites(
    doc,
    [...changes.error_code, ...changes.schema, ...changes.endpoint],
    names,
  );
  doc.transact(() => {
    for (const id of deletes) {
      deleteItem(doc, id);
    }
    for (const { id, fields } of updates) {
      updateItem(doc, id, fields);
    }
    appendItems(doc, inserts);
  }, origin);
}
