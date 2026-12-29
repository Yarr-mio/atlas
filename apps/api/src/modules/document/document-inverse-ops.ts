import { HttpStatus } from '@nestjs/common';
import {
  addLink,
  canonicalJson,
  deleteItem,
  DocShare,
  prdBodyJson,
  prdSectionBody,
  removeLink,
  selectMarkdown,
  selectPolicyTable,
  selectPolicyTableTitles,
  selectPrdInfo,
  setPolicyCell,
  setPrdInfo,
} from '@polaris/doc-model';
import {
  AgentGrantType,
  DocumentInversePayload,
  type DocLink,
  type DocumentInverseOp,
  ErrorCode,
  type RevertiblePlanningChangeItem,
} from '@polaris/schema';
import * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import { markdownInverseChange } from '@/modules/dev-doc/markdown-inverse.ts';
import { writeMarkdownChange } from '@/modules/dev-doc/markdown-section-range.ts';
import {
  isXmlBlocksWrapper,
  snapshotYdocItemFields,
  XML_BLOCKS_KEY,
} from '@/modules/document/ydoc-item-snapshot.ts';
import { assertNoLaterContent } from '@/modules/document/revert-dependents.ts';
import { assertScreenCanvasRevertInvariants } from '@/modules/document/screen-revert-invariants.ts';

const REVERT_CONFLICT = '현재 문서 상태와 충돌해 되돌릴 수 없습니다.';

const InverseOp = {
  MarkdownReplace: 'markdown_replace',
  YdocItemDelete: 'ydoc_item_delete',
  YdocItemRestore: 'ydoc_item_restore',
  YdocLinkDelete: 'ydoc_link_delete',
  YdocLinkRestore: 'ydoc_link_restore',
  PrdInfoRestore: 'prd_info_restore',
  PrdSectionRestore: 'prd_section_restore',
  PolicyCellRestore: 'policy_cell_restore',
} as const;

const NodeType = { Text: 'text' } as const;

function revertConflict(): AppError {
  return new AppError(
    ErrorCode.DocumentRevertConflict,
    HttpStatus.CONFLICT,
    REVERT_CONFLICT,
  );
}

function assertEqualCanonical(actual: unknown, expected: unknown): void {
  if (expected === undefined) {
    return;
  }
  if (canonicalJson(actual) !== canonicalJson(expected)) {
    throw revertConflict();
  }
}

interface RawXmlNode {
  type?: unknown;
  text?: unknown;
  marks?: unknown;
  attrs?: unknown;
  content?: unknown;
}

function buildXmlTextNode(node: RawXmlNode): Y.XmlText {
  const text = typeof node.text === 'string' ? node.text : '';
  const xmlText = new Y.XmlText(text);
  const marks =
    typeof node.marks === 'object' && node.marks !== null
      ? (node.marks as Record<string, unknown>)
      : null;
  if (marks && Object.keys(marks).length > 0) {
    xmlText.format(0, text.length, marks);
  }
  return xmlText;
}

function buildXmlElementNode(node: RawXmlNode): Y.XmlElement {
  const el = new Y.XmlElement(String(node.type));
  if (typeof node.attrs === 'object' && node.attrs !== null) {
    for (const [key, value] of Object.entries(node.attrs)) {
      el.setAttribute(key, value as string);
    }
  }
  if (Array.isArray(node.content)) {
    el.insert(0, buildXmlNodes(node.content));
  }
  return el;
}

function buildXmlNodes(
  nodes: readonly unknown[],
): (Y.XmlElement | Y.XmlText)[] {
  const result: (Y.XmlElement | Y.XmlText)[] = [];
  for (const raw of nodes) {
    if (typeof raw !== 'object' || raw === null) {
      continue;
    }
    const node = raw as RawXmlNode;
    if (node.type === NodeType.Text && typeof node.text === 'string') {
      result.push(buildXmlTextNode(node));
    } else if (typeof node.type === 'string') {
      result.push(buildXmlElementNode(node));
    }
  }
  return result;
}

function restoreYdocItem(
  doc: Y.Doc,
  itemId: string,
  previousFields: Record<string, unknown>,
): void {
  const items = doc.getMap<Y.Map<unknown>>(DocShare.Items);
  let item = items.get(itemId);
  if (!item) {
    item = new Y.Map<unknown>();
    items.set(itemId, item);
  }
  for (const key of [...item.keys()]) {
    if (!(key in previousFields)) {
      item.delete(key);
    }
  }
  for (const [key, value] of Object.entries(previousFields)) {
    if (isXmlBlocksWrapper(value)) {
      const fragment = new Y.XmlFragment();
      const nodes = buildXmlNodes(value[XML_BLOCKS_KEY]);
      if (nodes.length > 0) {
        fragment.insert(0, nodes);
      }
      item.set(key, fragment);
    } else {
      item.set(key, value);
    }
  }
}

function currentPolicyCellText(
  doc: Y.Doc,
  rowId: string,
  columnId: string,
): string {
  for (const { id } of selectPolicyTableTitles(doc)) {
    const row = selectPolicyTable(doc, id)?.rows.find((r) => r.id === rowId);
    if (row) {
      return row.cells[columnId] ?? '';
    }
  }
  return '';
}

function restorePrdSection(
  doc: Y.Doc,
  sectionId: string,
  previousBlocks: readonly unknown[],
  afterBlocks: readonly unknown[] | undefined,
): void {
  const body = prdSectionBody(doc, sectionId);
  if (!body) {
    if (afterBlocks !== undefined) {
      throw revertConflict();
    }
    return;
  }
  assertEqualCanonical(prdBodyJson(body), afterBlocks);
  doc.transact(() => {
    if (body.length > 0) {
      body.delete(0, body.length);
    }
    const nodes = buildXmlNodes(previousBlocks);
    if (nodes.length > 0) {
      body.insert(0, nodes);
    }
  });
}

/** 함께 만든 항목을 그 뒤 따로 지웠는지(기능 명세의 화면 연결 떼기 등). 더 지울 것이 없다 */
function isRemovedPart(
  doc: Y.Doc,
  op: Extract<DocumentInverseOp, { kind: 'ydoc_item_delete' }>,
): boolean {
  const item = doc.getMap<Y.Map<unknown>>(DocShare.Items).get(op.itemId);
  return op.part === true && item?.get('deleted') === true;
}

function applySingleInverseOp(doc: Y.Doc, op: DocumentInverseOp): void {
  switch (op.kind) {
    case InverseOp.MarkdownReplace:
      writeMarkdownChange(doc, markdownInverseChange(selectMarkdown(doc), op));
      return;
    case InverseOp.YdocItemDelete:
      if (isRemovedPart(doc, op)) {
        return;
      }
      assertEqualCanonical(
        snapshotYdocItemFields(doc, op.itemId),
        op.afterFields,
      );
      deleteItem(doc, op.itemId);
      return;
    case InverseOp.YdocItemRestore:
      assertEqualCanonical(
        snapshotYdocItemFields(doc, op.itemId),
        op.afterFields,
      );
      restoreYdocItem(doc, op.itemId, op.previousFields);
      return;
    case InverseOp.YdocLinkDelete:
      removeLink(doc, op.linkId);
      return;
    case InverseOp.YdocLinkRestore:
      removeLink(doc, op.linkId);
      addLink(doc, { id: op.linkId, ...(op.previousFields as DocLink) });
      return;
    case InverseOp.PrdInfoRestore:
      assertEqualCanonical(selectPrdInfo(doc)[op.field], op.afterValue);
      setPrdInfo(doc, op.field, op.previousValue);
      return;
    case InverseOp.PrdSectionRestore:
      restorePrdSection(doc, op.sectionId, op.previousBlocks, op.afterBlocks);
      return;
    case InverseOp.PolicyCellRestore:
      assertEqualCanonical(
        currentPolicyCellText(doc, op.rowId, op.columnId),
        op.afterText,
      );
      setPolicyCell(
        doc,
        { rowId: op.rowId, columnId: op.columnId },
        op.previousText,
      );
      return;
  }
}

/** 역연산 배열을 역순으로 적용해 문서를 되돌린다(W14-04 · W14-05 공용) */
export function applyInverseOps(
  doc: Y.Doc,
  ops: readonly DocumentInverseOp[],
): void {
  for (let i = ops.length - 1; i >= 0; i -= 1) {
    applySingleInverseOp(doc, ops[i]!);
  }
  assertScreenCanvasRevertInvariants(doc, ops);
  assertNoLaterContent(doc, ops);
}

export interface RevertibleInverseRow {
  changeId: string;
  inverseOpsJson: unknown;
  revertedAt: Date | null;
  createdAt: Date;
  change: {
    actors: {
      user: { id: string; name: string };
      viaClientName: string | null;
      viaGrant: {
        grantType: AgentGrantType;
        name: string;
        clientName: string | null;
      } | null;
    }[];
  };
}

export function mapRevertibleRow(
  row: RevertibleInverseRow,
): RevertiblePlanningChangeItem {
  const parsed = DocumentInversePayload.safeParse(row.inverseOpsJson);
  const ops = parsed.success ? parsed.data.ops : [];
  return {
    changeId: row.changeId,
    at: row.createdAt.toISOString(),
    opsCount: ops.filter((op) => !('part' in op)).length,
    revertedAt: row.revertedAt?.toISOString() ?? null,
    actors: row.change.actors.map(({ user, viaClientName, viaGrant }) => ({
      userId: user.id,
      name: user.name,
      via: viaGrant
        ? viaGrant.grantType === AgentGrantType.enum.pat
          ? viaGrant.name
          : (viaGrant.clientName ?? viaGrant.name)
        : viaClientName,
    })),
  };
}
