import {
  addPrdRow,
  deletePrdRow,
  prdBodyJson,
  prdSectionBody,
  selectPrdInfo,
  selectPrdSections,
  setPrdCell,
  setPrdInfo,
} from '@polaris/doc-model';
import {
  classifyPlanningOpKind,
  type DocumentProposalChangeSummary,
  type PrdColumn,
  type PrdEditOp,
  PrdNodeType,
} from '@polaris/schema';
import * as Y from 'yjs';
import {
  assertFound,
  createApplyResult,
  hasTargetId,
  makeSummary,
  type PlanningOpApplyResult,
  recordItemRestore,
} from '@/modules/planning-proposal/planning-ops-common.ts';

const PrdOp = {
  SetInfo: 'set_info',
  UpdateSection: 'update_section',
  AddRow: 'add_row',
  UpdateRow: 'update_row',
  DeleteRow: 'delete_row',
} as const;

const SectionMode = { Replace: 'replace', Append: 'append' } as const;

function paragraphNodes(text: string): Y.XmlElement[] {
  return text.split('\n').map((line) => {
    const p = new Y.XmlElement(PrdNodeType.enum.paragraph);
    if (line.length > 0) {
      p.insert(0, [new Y.XmlText(line)]);
    }
    return p;
  });
}

function resolveSectionId(
  doc: Y.Doc,
  op: Extract<PrdEditOp, { op: 'update_section' }>,
): string {
  if (op.sectionId) {
    return op.sectionId;
  }
  const found = selectPrdSections(doc).find((s) => s.key === op.sectionKey);
  assertFound(found, `PRD 절을 찾을 수 없습니다(${op.sectionKey ?? ''}).`);
  return found.id;
}

function applyUpdateSection(
  doc: Y.Doc,
  op: Extract<PrdEditOp, { op: 'update_section' }>,
  out: PlanningOpApplyResult,
): void {
  const sectionId = resolveSectionId(doc, op);
  const body = prdSectionBody(doc, sectionId);
  assertFound(body, `PRD 절 본문을 찾을 수 없습니다(${sectionId}).`);
  const previousBlocks = prdBodyJson(body);
  doc.transact(() => {
    if (op.mode === SectionMode.Replace && body.length > 0) {
      body.delete(0, body.length);
    }
    const nodes = paragraphNodes(op.text);
    if (nodes.length > 0) {
      body.insert(body.length, nodes);
    }
  });
  out.inverseOps.push({
    kind: 'prd_section_restore',
    sectionId,
    previousBlocks,
    afterBlocks: prdBodyJson(body),
  });
}

function applyRowCells(
  doc: Y.Doc,
  rowId: string,
  cells: Readonly<Record<string, string>>,
): void {
  for (const [column, value] of Object.entries(cells)) {
    const ok = setPrdCell(doc, { rowId, column: column as PrdColumn }, value);
    assertFound(ok, `PRD 표 칸(${column})을 수정할 수 없습니다.`);
  }
}

export function applyPrdOps(
  doc: Y.Doc,
  ops: readonly PrdEditOp[],
): PlanningOpApplyResult {
  const out = createApplyResult();
  for (const op of ops) {
    switch (op.op) {
      case PrdOp.SetInfo: {
        const previousValue = selectPrdInfo(doc)[op.field];
        const ok = setPrdInfo(doc, op.field, op.value);
        assertFound(ok, `PRD 문서 정보(${op.field})를 수정할 수 없습니다.`);
        out.inverseOps.push({
          kind: 'prd_info_restore',
          field: op.field,
          previousValue,
          afterValue: op.value,
        });
        break;
      }
      case PrdOp.UpdateSection:
        applyUpdateSection(doc, op, out);
        break;
      case PrdOp.AddRow: {
        const rowId = addPrdRow(doc, op.table);
        out.createdIds.push(rowId);
        out.inverseOps.push({ kind: 'ydoc_item_delete', itemId: rowId });
        if (op.cells) {
          applyRowCells(doc, rowId, op.cells);
        }
        break;
      }
      case PrdOp.UpdateRow:
        recordItemRestore(doc, op.rowId, out.inverseOps);
        applyRowCells(doc, op.rowId, op.cells);
        break;
      case PrdOp.DeleteRow:
        recordItemRestore(doc, op.rowId, out.inverseOps);
        assertFound(
          deletePrdRow(doc, op.rowId),
          `PRD 행을 찾을 수 없습니다(${op.rowId}).`,
        );
        break;
    }
  }
  return out;
}

export function prdTargetAnchorIds(
  doc: Y.Doc,
  ops: readonly PrdEditOp[],
): string[] {
  const ids = new Set<string>();
  for (const op of ops) {
    if (op.op === PrdOp.UpdateSection) {
      const id =
        op.sectionId ??
        selectPrdSections(doc).find((s) => s.key === op.sectionKey)?.id;
      hasTargetId(ids, id);
    } else if (op.op === PrdOp.UpdateRow || op.op === PrdOp.DeleteRow) {
      ids.add(op.rowId);
    }
  }
  return [...ids];
}

const PRD_SUMMARY_LABEL: {
  [K in PrdEditOp['op']]: (op: Extract<PrdEditOp, { op: K }>) => string;
} = {
  set_info: (op) => `문서 정보 수정 (${op.field})`,
  update_section: (op) =>
    `PRD 절 ${op.mode === SectionMode.Replace ? '교체' : '추가'} (${op.sectionKey ?? op.sectionId ?? ''})`,
  add_row: (op) => `PRD 표 행 추가 (${op.table})`,
  update_row: () => 'PRD 표 행 수정',
  delete_row: () => 'PRD 표 행 삭제',
};

export function summarizePrdOps(
  ops: readonly PrdEditOp[],
): DocumentProposalChangeSummary[] {
  return ops.map((op) => {
    const labelFn = PRD_SUMMARY_LABEL[op.op] as (item: PrdEditOp) => string;
    return makeSummary(classifyPlanningOpKind(op.op), labelFn(op));
  });
}
