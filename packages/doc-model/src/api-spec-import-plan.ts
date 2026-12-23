import {
  ApiItemType,
  type ItemChangeKind,
  SetCellPrefix,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  deleted,
  diffSpecNodes,
  type SpecChange,
  updated,
} from './api-spec-diff.ts';
import {
  type SpecNode,
  type SpecNodes,
  specNodesOf,
} from './api-spec-nodes.ts';
import { selectApiSpec } from './api-spec-view.ts';
import { liveItem } from './commands.ts';
import { fixedDocDependents } from './fixed-doc-dependents.ts';
import { isLive, itemsOf } from './structure.ts';

const { endpoint, schema, error_code, param, response } = ApiItemType.enum;
/** 가져오기로 견주는 최상위 항목, 보여 줄 순서 */
export const API_IMPORT_TYPES = [endpoint, schema, error_code] as const;
export type ApiImportType = (typeof API_IMPORT_TYPES)[number];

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

/** 남는 항목에서 지워지는 매개변수 · 응답 · 필드. path는 그 항목 안의 자리(`200` → `memo`) */
export interface ApiImportRemoval {
  readonly type: ApiItemType;
  readonly path: readonly string[];
}

/** 미리보기 한 줄 */
export interface ApiImportChange {
  readonly kind: ItemChangeKind;
  readonly name: string;
  /** updated일 때 바뀐 칸 이름(이력과 같은 이름) */
  readonly fields: readonly string[];
  /** updated일 때 그 안에서 지워지는 것 */
  readonly removals: readonly ApiImportRemoval[];
}

export type ApiImportPlan = Readonly<
  Record<ApiImportType, readonly ApiImportChange[]>
>;

export type SpecChanges = Readonly<
  Record<ApiImportType, readonly SpecChange[]>
>;

/** 지금 살아 있는 항목의 id. 미리보기를 열 때 읽어 두면, 그 뒤에 생긴 항목을 가져오기가 지우지 않는다 */
export function liveItemIds(doc: Y.Doc): ReadonlySet<string> {
  return new Set(
    [...itemsOf(doc).entries()].flatMap(([id, item]) =>
      isLive(item) ? [id] : [],
    ),
  );
}

type IdTest = (id: string) => boolean;

/** 미리보기를 연 뒤에 생겼거나, 그 뒤에 생긴 것이 안에 있거나 그것이 고른 항목은 지우지 않는다 */
function deletableIn(doc: Y.Doc, known: ReadonlySet<string>): IdTest {
  const dependents = fixedDocDependents(doc);
  const deletable: IdTest = (id) =>
    known.has(id) &&
    (dependents.get(id) ?? []).every(
      (each) =>
        known.has(each) &&
        (liveItem(doc, each)?.get('parent') !== id || deletable(each)),
    );
  return deletable;
}

function withoutKept(
  changes: readonly SpecChange[],
  deletable: IdTest,
): SpecChange[] {
  return changes.flatMap((change): SpecChange[] => {
    if (change.kind === deleted) {
      return deletable(change.id) ? [change] : [];
    }
    if (change.kind !== updated) {
      return [change];
    }
    const children = withoutKept(change.children, deletable);
    const size = change.cells.length + change.members.length + children.length;
    return size === 0 ? [] : [{ ...change, children }];
  });
}

/** 파일과 문서를 견준 것. known이 있으면 그 안의 항목만 지울 대상으로 삼는다 */
export function specChanges(
  doc: Y.Doc,
  draft: SpecNodes,
  known?: ReadonlySet<string>,
): SpecChanges {
  const current = specNodesOf(selectApiSpec(doc));
  const deletable = known && deletableIn(doc, known);
  const changesOf = (type: ApiImportType) => {
    const next = draft[type];
    const changes =
      next === undefined ? [] : diffSpecNodes(current[type], next);
    return deletable ? withoutKept(changes, deletable) : changes;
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

const labelOf = ({ type, key, cells }: SpecNode) =>
  type === param ? String(cells['name']) : key;

function removalsOf(changes: readonly SpecChange[]): ApiImportRemoval[] {
  return changes.flatMap((change): ApiImportRemoval[] => {
    const label = labelOf(change.node);
    if (change.kind === deleted) {
      return [{ type: change.node.type, path: [label] }];
    }
    return change.kind === updated
      ? removalsOf(change.children).map(({ type, path }) => ({
          type,
          path: [label, ...path],
        }))
      : [];
  });
}

function previewOf(change: SpecChange): ApiImportChange {
  const { kind, node } = change;
  if (change.kind !== updated) {
    return { kind, name: node.key, fields: [], removals: [] };
  }
  const fields = [
    ...change.cells,
    ...change.members.map(({ prefix }) => MEMBER_FIELD[prefix]),
    ...change.children.map((child) => childField(node, child)),
  ];
  return {
    kind,
    name: node.key,
    fields: [...new Set(fields)].sort(),
    removals: removalsOf(change.children),
  };
}

/** 지금 문서에 가져오면 바뀔 것(CM-9 미리보기). 문서는 바꾸지 않는다 */
export function planApiImport(
  doc: Y.Doc,
  draft: SpecNodes,
  known?: ReadonlySet<string>,
): ApiImportPlan {
  const changes = specChanges(doc, draft, known);
  return {
    endpoint: changes.endpoint.map(previewOf),
    schema: changes.schema.map(previewOf),
    error_code: changes.error_code.map(previewOf),
  };
}
