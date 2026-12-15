import { IaItemType, IaNodeKind } from '@polaris/schema';
import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';
import type * as Y from 'yjs';
import { insertItem, moveItem } from './commands.ts';
import { deleteIaLinksOf } from './ia-link-commands.ts';
import { iaNodeRecords, IaKey, liveIaNode } from './ia-structure.ts';
import {
  iaDescendants,
  iaSiblings,
  type IaNodeView,
  selectIaNodes,
} from './ia-tree.ts';
import { itemsOf, ItemKey } from './structure.ts';

/** 새 항목 이름(IA-4: 이름은 필수라 빈 이름으로 만들지 않는다) */
export const NEW_IA_NODE_TITLE = '새 항목';

/** 상위 구분 → 새 하위 항목의 구분. 한 단계 아래 구분으로 시작한다 */
const CHILD_KIND: Readonly<Record<IaNodeKind, IaNodeKind>> = {
  service: IaNodeKind.enum.main_menu,
  main_menu: IaNodeKind.enum.sub_group,
  sub_group: IaNodeKind.enum.detail,
  detail: IaNodeKind.enum.detail,
  external: IaNodeKind.enum.detail,
};

export interface AddIaNodeInput {
  /** null이면 최상위 */
  readonly parent: string | null;
  readonly title?: string;
  /** 없으면 상위의 한 단계 아래 구분(최상위는 서비스) */
  readonly kind?: IaNodeKind;
}

function defaultKind(doc: Y.Doc, parent: string | null): IaNodeKind {
  if (parent === null) {
    return IaNodeKind.enum.service;
  }
  const kind = IaNodeKind.safeParse(liveIaNode(doc, parent)?.get(IaKey.Kind));
  return kind.success ? CHILD_KIND[kind.data] : IaNodeKind.enum.detail;
}

/** 항목을 상위의 맨 뒤 하위로 만든다. 상위가 살아 있는 노드가 아니면 null */
export function addIaNode(
  doc: Y.Doc,
  input: AddIaNodeInput,
  origin?: unknown,
): string | null {
  if (input.parent !== null && !liveIaNode(doc, input.parent)) {
    return null;
  }
  const id = crypto.randomUUID();
  insertItem(
    doc,
    {
      id,
      fields: {
        [IaKey.Type]: IaItemType.enum.ia_node,
        [IaKey.Title]: input.title ?? NEW_IA_NODE_TITLE,
        [IaKey.Kind]: input.kind ?? defaultKind(doc, input.parent),
        [IaKey.Parent]: input.parent,
      },
    },
    origin,
  );
  return id;
}

export interface IaNodePatch {
  readonly title?: string;
  readonly kind?: IaNodeKind;
}

/** 이름 · 구분을 칸 단위로 고친다. 없는 노드면 false */
export function updateIaNode(
  doc: Y.Doc,
  id: string,
  patch: IaNodePatch,
  origin?: unknown,
): boolean {
  const item = liveIaNode(doc, id);
  if (!item) {
    return false;
  }
  doc.transact(() => {
    if (patch.title !== undefined) {
      item.set(IaKey.Title, patch.title);
    }
    if (patch.kind !== undefined) {
      item.set(IaKey.Kind, patch.kind);
    }
  }, origin);
  return true;
}

/** 상위로 고를 수 있는지(IA-6): 자기 자신 · 자기 하위 · 없는 노드는 안 된다. null은 최상위 */
export function canSetIaParent(
  doc: Y.Doc,
  id: string,
  parent: string | null,
): boolean {
  if (!liveIaNode(doc, id)) {
    return false;
  }
  if (parent === null) {
    return true;
  }
  return (
    parent !== id &&
    liveIaNode(doc, parent) !== undefined &&
    !iaDescendants(selectIaNodes(doc), id).has(parent)
  );
}

/** 상위를 바꾼다. 새 상위의 맨 뒤 하위가 된다. 고를 수 없는 상위면 false */
export function setIaParent(
  doc: Y.Doc,
  id: string,
  parent: string | null,
  origin?: unknown,
): boolean {
  const item = liveIaNode(doc, id);
  if (!item || !canSetIaParent(doc, id, parent)) {
    return false;
  }
  doc.transact(() => {
    item.set(IaKey.Parent, parent);
    moveItem(doc, id, {}, origin);
  }, origin);
  return true;
}

export const IaOrderStep = { Earlier: -1, Later: 1 } as const;
export type IaOrderStep = (typeof IaOrderStep)[keyof typeof IaOrderStep];

/** 두 pos 사이 키. 같은 pos(동시 삽입)면 아래쪽 경계를 비운다 */
function keyBetween(lower: string | null, upper: string | null): string {
  return lower !== null && upper !== null && lower >= upper
    ? generateKeyBetween(null, upper)
    : generateKeyBetween(lower, upper);
}

function posOf(doc: Y.Doc, node: IaNodeView | undefined): string | null {
  if (!node) {
    return null;
  }
  return String(itemsOf(doc).get(node.id)?.get(ItemKey.Pos) ?? '') || null;
}

/** 형제 사이 순서를 한 칸 앞 · 뒤로(IA-6 `순서 앞으로` · `순서 뒤로`). 끝이라 못 옮기면 false */
export function moveIaNodeOrder(
  doc: Y.Doc,
  id: string,
  step: IaOrderStep,
  origin?: unknown,
): boolean {
  const nodes = selectIaNodes(doc);
  const node = nodes.find((n) => n.id === id);
  const item = liveIaNode(doc, id);
  if (!node || !item) {
    return false;
  }
  const siblings = iaSiblings(nodes, node.parent);
  const target = node.index + step;
  if (target < 0 || target >= siblings.length) {
    return false;
  }
  const [lower, upper] =
    step === IaOrderStep.Earlier
      ? [siblings[target - 1], siblings[target]]
      : [siblings[target], siblings[target + 1]];
  const pos = keyBetween(posOf(doc, lower), posOf(doc, upper));
  doc.transact(() => item.set(ItemKey.Pos, pos), origin);
  return true;
}

/**
 * 항목을 지운다(IA-7). 하위는 한 단계 위로 올라가 지운 자리에 순서대로 서고,
 * 이 항목에 걸린 이동 연결도 함께 지운다. 한 트랜잭션이라 ⌘Z 한 번에 돌아온다
 */
export function deleteIaNode(
  doc: Y.Doc,
  id: string,
  origin?: unknown,
): boolean {
  const item = liveIaNode(doc, id);
  const nodes = selectIaNodes(doc);
  const node = nodes.find((n) => n.id === id);
  if (!item || !node) {
    return false;
  }
  const children = iaSiblings(nodes, id);
  const next = iaSiblings(nodes, node.parent)[node.index + 1];
  const own = posOf(doc, node);
  const upper = posOf(doc, next);
  const keys = generateNKeysBetween(
    own,
    upper !== null && own !== null && upper <= own ? null : upper,
    children.length,
  );
  doc.transact(() => {
    children.forEach((child, index) => {
      const childItem = itemsOf(doc).get(child.id);
      if (childItem) {
        childItem.set(IaKey.Parent, node.parent);
        childItem.set(ItemKey.Pos, keys[index] ?? '');
      }
    });
    deleteIaLinksOf(doc, id);
    item.set(ItemKey.Deleted, true);
  }, origin);
  return true;
}

/** 지운 것까지 노드가 하나라도 있었는지. 빈 IA 틀(IA-1)은 한 번만 채운다 */
export function hasIaNodes(doc: Y.Doc): boolean {
  return iaNodeRecords(doc).size > 0;
}

/** 빈 IA 틀(IA-1): 프로젝트 이름의 최상위 항목 하나. 서버가 처음 불러올 때 부른다 */
export function seedIa(
  doc: Y.Doc,
  projectName: string,
  origin?: unknown,
): boolean {
  if (hasIaNodes(doc)) {
    return false;
  }
  addIaNode(
    doc,
    { parent: null, title: projectName, kind: IaNodeKind.enum.service },
    origin,
  );
  return true;
}
