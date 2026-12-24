import {
  addLink,
  deleteItem,
  DocShare,
  markdownTextOf,
  prdSectionBody,
  removeLink,
  selectMarkdown,
  setPolicyCell,
  setPrdInfo,
} from '@polaris/doc-model';
import {
  AgentGrantType,
  DocumentInversePayload,
  type DocLink,
  type DocumentInverseOp,
  type RevertiblePlanningChangeItem,
} from '@polaris/schema';
import * as Y from 'yjs';
import { applyMarkdownInverse } from '@/modules/dev-doc/markdown-edit.ts';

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

function replaceMarkdownText(doc: Y.Doc, nextMarkdown: string): void {
  const text = markdownTextOf(doc);
  if (text.length > 0) {
    text.delete(0, text.length);
  }
  if (nextMarkdown.length > 0) {
    text.insert(0, nextMarkdown);
  }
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
    item.set(key, value);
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

function restorePrdSection(
  doc: Y.Doc,
  sectionId: string,
  previousBlocks: readonly unknown[],
): void {
  const body = prdSectionBody(doc, sectionId);
  if (!body) {
    return;
  }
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

function applySingleInverseOp(doc: Y.Doc, op: DocumentInverseOp): void {
  switch (op.kind) {
    case InverseOp.MarkdownReplace:
      replaceMarkdownText(doc, applyMarkdownInverse(selectMarkdown(doc), op));
      return;
    case InverseOp.YdocItemDelete:
      deleteItem(doc, op.itemId);
      return;
    case InverseOp.YdocItemRestore:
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
      setPrdInfo(doc, op.field, op.previousValue);
      return;
    case InverseOp.PrdSectionRestore:
      restorePrdSection(doc, op.sectionId, op.previousBlocks);
      return;
    case InverseOp.PolicyCellRestore:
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
}

export interface RevertibleInverseRow {
  changeId: string;
  inverseOpsJson: unknown;
  revertedAt: Date | null;
  createdAt: Date;
  change: {
    actors: {
      user: { id: string; name: string };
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
  return {
    changeId: row.changeId,
    at: row.createdAt.toISOString(),
    opsCount: parsed.success ? parsed.data.ops.length : 0,
    revertedAt: row.revertedAt?.toISOString() ?? null,
    actors: row.change.actors.map(({ user, viaGrant }) => ({
      userId: user.id,
      name: user.name,
      via: viaGrant
        ? viaGrant.grantType === AgentGrantType.enum.pat
          ? viaGrant.name
          : (viaGrant.clientName ?? viaGrant.name)
        : null,
    })),
  };
}
