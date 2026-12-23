import {
  ApiItemType,
  ItemChangeKind,
  type SetCellPrefix,
} from '@polaris/schema';
import type { SpecNode } from './api-spec-nodes.ts';

export const { added, updated, deleted } = ItemChangeKind.enum;

export interface MemberChange {
  readonly prefix: SetCellPrefix;
  readonly value: string;
  readonly on: boolean;
}

/** 항목 하나의 바뀐 것. added · updated의 node는 파일 쪽, deleted는 문서 쪽 */
export type SpecChange =
  | { readonly kind: typeof added; readonly node: SpecNode }
  | {
      readonly kind: typeof deleted;
      readonly node: SpecNode;
      readonly id: string;
    }
  | {
      readonly kind: typeof updated;
      readonly node: SpecNode;
      readonly id: string;
      readonly cells: readonly string[];
      readonly members: readonly MemberChange[];
      readonly children: readonly SpecChange[];
    };

function changedMembers(before: SpecNode, after: SpecNode): MemberChange[] {
  return Object.entries(after.members ?? {}).flatMap(([key, values]) => {
    const prefix = key as SetCellPrefix;
    const old = before.members?.[prefix] ?? [];
    const switched = (from: readonly string[], to: readonly string[]) =>
      to.filter((value) => !from.includes(value));
    return [
      ...switched(old, values).map((value) => ({ prefix, value, on: true })),
      ...switched(values, old).map((value) => ({ prefix, value, on: false })),
    ];
  });
}

function changedNode(
  before: SpecNode & { id: string },
  after: SpecNode,
): SpecChange[] {
  const cells = Object.entries(after.cells).flatMap(([key, value]) =>
    value === undefined || value === before.cells[key] ? [] : [key],
  );
  const members = changedMembers(before, after);
  const children = Object.entries(after.children ?? {}).flatMap(
    ([type, nodes]) =>
      diffSpecNodes(before.children?.[type as ApiItemType] ?? [], nodes),
  );
  return cells.length + members.length + children.length === 0
    ? []
    : [{ kind: updated, node: after, id: before.id, cells, members, children }];
}

const isStored = (node: SpecNode): node is SpecNode & { id: string } =>
  node.id !== undefined;

/**
 * 문서의 항목들과 파일의 항목들을 이름으로 맞춰 바뀐 것만 돌려준다(CM-9).
 * 동시에 만들어 이름이 겹친 항목은 첫 항목만 맞추고 나머지는 건드리지 않는다
 */
export function diffSpecNodes(
  current: readonly SpecNode[],
  next: readonly SpecNode[],
): SpecChange[] {
  const stored = new Map<string, SpecNode & { id: string }>();
  for (const node of current) {
    if (isStored(node) && !stored.has(node.key)) {
      stored.set(node.key, node);
    }
  }
  const nextKeys = new Set(next.map(({ key }) => key));
  return [
    ...next.flatMap((node): SpecChange[] => {
      const before = stored.get(node.key);
      return before ? changedNode(before, node) : [{ kind: added, node }];
    }),
    ...current
      .filter(isStored)
      .filter(({ key }) => !nextKeys.has(key))
      .map((node): SpecChange => ({ kind: deleted, node, id: node.id })),
  ];
}
