import {
  ApiItemType,
  ApiSchemaCells,
  EndpointCells,
  ErrorCodeCells,
  FieldCells,
  type ItemChangeKind,
  ParamCells,
  ResponseCells,
  SetCellPrefix,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  added,
  deleted,
  diffSpecNodes,
  type SpecChange,
} from './api-spec-diff.ts';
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

const { endpoint, schema, error_code, param, response } = ApiItemType.enum;
/** 가져오기로 견주는 최상위 항목, 보여 줄 순서 */
export const API_IMPORT_TYPES = [endpoint, schema, error_code] as const;
export type ApiImportType = (typeof API_IMPORT_TYPES)[number];

const CELLS: Readonly<Record<ApiItemType, CellsSchema<object>>> = {
  endpoint: EndpointCells,
  schema: ApiSchemaCells,
  error_code: ErrorCodeCells,
  param: ParamCells,
  response: ResponseCells,
  field: FieldCells,
};

/** 바뀐 것을 이력(CM-6)과 같은 칸 이름으로 부른다 */
const MEMBER_FIELD: Readonly<Record<SetCellPrefix, string>> = {
  [SetCellPrefix.Tag]: 'tags',
  [SetCellPrefix.Error]: 'errors',
  [SetCellPrefix.Owner]: 'owners',
};
const CHILD_FIELD: Readonly<Partial<Record<ApiItemType, string>>> = {
  [param]: 'params',
  [response]: 'responses',
};
const REQUEST_FIELDS = 'requestFields';
const FIELDS = 'fields';

/** 미리보기 한 줄 */
export interface ApiImportChange {
  readonly kind: ItemChangeKind;
  readonly name: string;
  /** updated일 때 바뀐 칸 이름(이력과 같은 이름) */
  readonly fields: readonly string[];
}

export type ApiImportPlan = Readonly<
  Record<ApiImportType, readonly ApiImportChange[]>
>;

type SpecChanges = Readonly<Record<ApiImportType, readonly SpecChange[]>>;

function specChanges(doc: Y.Doc, draft: SpecNodes): SpecChanges {
  const current = specNodesOf(selectApiSpec(doc));
  const changesOf = (type: ApiImportType) => {
    const next = draft[type];
    return next === undefined ? [] : diffSpecNodes(current[type], next);
  };
  return {
    endpoint: changesOf(endpoint),
    schema: changesOf(schema),
    error_code: changesOf(error_code),
  };
}

function childField(parent: SpecNode, { node }: SpecChange): string {
  const own = parent.type === endpoint ? REQUEST_FIELDS : FIELDS;
  return CHILD_FIELD[node.type] ?? own;
}

function previewOf(change: SpecChange): ApiImportChange {
  const { kind, node } = change;
  if (!('cells' in change)) {
    return { kind, name: node.key, fields: [] };
  }
  const fields = [
    ...change.cells,
    ...change.members.map(({ prefix }) => MEMBER_FIELD[prefix]),
    ...change.children.map((child) => childField(node, child)),
  ];
  return { kind, name: node.key, fields: [...new Set(fields)].sort() };
}

/** 지금 문서에 가져오면 바뀔 것(CM-9 미리보기). 문서는 바꾸지 않는다 */
export function planApiImport(doc: Y.Doc, draft: SpecNodes): ApiImportPlan {
  const changes = specChanges(doc, draft);
  return {
    endpoint: changes.endpoint.map(previewOf),
    schema: changes.schema.map(previewOf),
    error_code: changes.error_code.map(previewOf),
  };
}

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

/**
 * 파일의 명세를 문서에 반영한다(CM-9). 이름이 같은 항목은 id를 그대로 두고(AC-CM-08) 바뀐 칸만 쓴다.
 * 트랜잭션 하나라 ⌘Z 한 번에 돌아온다. 미리보기 뒤에 팀원이 고친 것까지 지금 문서로 다시 견준다
 */
export function importApiSpec(
  doc: Y.Doc,
  draft: SpecNodes,
  origin?: unknown,
): void {
  const changes = specChanges(doc, draft);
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
