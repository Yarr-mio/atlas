import {
  addIaLink,
  addIaNode,
  deleteIaLink,
  deleteIaNode,
  iaSiblings,
  selectIaLinks,
  selectIaNodes,
  setIaParent,
  updateIaLink,
  updateIaNode,
} from '@polaris/doc-model';
import {
  classifyPlanningOpKind,
  type DocumentProposalChangeSummary,
  type IaEditOp,
} from '@polaris/schema';
import type * as Y from 'yjs';
import {
  assertFound,
  createApplyResult,
  makeSummary,
  type PlanningOpApplyResult,
  recordItemRestore,
} from '@/modules/planning-proposal/planning-ops-common.ts';

const IaOp = {
  AddNode: 'add_node',
  UpdateNode: 'update_node',
  DeleteNode: 'delete_node',
  AddLink: 'add_link',
  UpdateLink: 'update_link',
  DeleteLink: 'delete_link',
} as const;

function snapshotBeforeDeleteNode(
  doc: Y.Doc,
  nodeId: string,
  out: PlanningOpApplyResult,
): void {
  recordItemRestore(doc, nodeId, out.inverseOps);
  for (const child of iaSiblings(selectIaNodes(doc), nodeId)) {
    recordItemRestore(doc, child.id, out.inverseOps);
  }
  for (const link of selectIaLinks(doc)) {
    if (link.from === nodeId || link.to === nodeId) {
      recordItemRestore(doc, link.id, out.inverseOps);
    }
  }
}

function applyUpdateNode(
  doc: Y.Doc,
  op: Extract<IaEditOp, { op: 'update_node' }>,
  out: PlanningOpApplyResult,
): void {
  recordItemRestore(doc, op.nodeId, out.inverseOps);
  if (op.title !== undefined || op.kind !== undefined) {
    assertFound(
      updateIaNode(doc, op.nodeId, { title: op.title, kind: op.kind }),
      `IA 노드를 찾을 수 없습니다(${op.nodeId}).`,
    );
  }
  if (op.parentId !== undefined) {
    assertFound(
      setIaParent(doc, op.nodeId, op.parentId),
      `IA 부모를 변경할 수 없습니다(${op.nodeId}).`,
    );
  }
}

function applyIaLinkOp(
  doc: Y.Doc,
  op: IaEditOp,
  out: PlanningOpApplyResult,
): void {
  if (op.op === IaOp.AddLink) {
    const id = addIaLink(doc, {
      from: op.fromId,
      to: op.toId,
      title: op.title,
      direction: op.direction,
    });
    assertFound(id, 'IA 이동 연결을 생성할 수 없습니다.');
    out.createdIds.push(id);
    out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: id });
  } else if (op.op === IaOp.UpdateLink) {
    recordItemRestore(doc, op.linkId, out.inverseOps);
    assertFound(
      updateIaLink(doc, op.linkId, {
        title: op.title,
        direction: op.direction,
        from: op.fromId,
        to: op.toId,
      }),
      `IA 이동 연결을 찾을 수 없습니다(${op.linkId}).`,
    );
  } else if (op.op === IaOp.DeleteLink) {
    recordItemRestore(doc, op.linkId, out.inverseOps);
    assertFound(
      deleteIaLink(doc, op.linkId),
      `IA 이동 연결을 찾을 수 없습니다(${op.linkId}).`,
    );
  }
}

export function applyIaOps(
  doc: Y.Doc,
  ops: readonly IaEditOp[],
): PlanningOpApplyResult {
  const out = createApplyResult();
  for (const op of ops) {
    if (op.op === IaOp.AddNode) {
      const id = addIaNode(doc, {
        parent: op.parentId,
        title: op.title,
        kind: op.kind,
      });
      assertFound(id, '상위 IA 노드를 찾을 수 없습니다.');
      out.createdIds.push(id);
      out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: id });
    } else if (op.op === IaOp.UpdateNode) {
      applyUpdateNode(doc, op, out);
    } else if (op.op === IaOp.DeleteNode) {
      snapshotBeforeDeleteNode(doc, op.nodeId, out);
      assertFound(
        deleteIaNode(doc, op.nodeId),
        `IA 노드를 찾을 수 없습니다(${op.nodeId}).`,
      );
    } else {
      applyIaLinkOp(doc, op, out);
    }
  }
  return out;
}

export function iaTargetAnchorIds(ops: readonly IaEditOp[]): string[] {
  const ids = new Set<string>();
  for (const op of ops) {
    if (op.op === IaOp.UpdateNode || op.op === IaOp.DeleteNode) {
      ids.add(op.nodeId);
    } else if (op.op === IaOp.UpdateLink || op.op === IaOp.DeleteLink) {
      ids.add(op.linkId);
    }
  }
  return [...ids];
}

const IA_SUMMARY_LABEL: {
  [K in IaEditOp['op']]: (op: Extract<IaEditOp, { op: K }>) => string;
} = {
  add_node: (op) => `IA 노드 추가 (${op.title})`,
  update_node: (op) => `IA 노드 수정${op.title ? ` (${op.title})` : ''}`,
  delete_node: () => 'IA 노드 삭제',
  add_link: (op) => `IA 이동 연결 추가${op.title ? ` (${op.title})` : ''}`,
  update_link: () => 'IA 이동 연결 수정',
  delete_link: () => 'IA 이동 연결 삭제',
};

export function summarizeIaOps(
  ops: readonly IaEditOp[],
): DocumentProposalChangeSummary[] {
  return ops.map((op) => {
    const labelFn = IA_SUMMARY_LABEL[op.op] as (item: IaEditOp) => string;
    return makeSummary(classifyPlanningOpKind(op.op), labelFn(op));
  });
}
