import {
  addPrdRow,
  checkDocument,
  ensureSchemaVersion,
  seedPrd,
  setPrdCell,
} from '@polaris/doc-model';
import { type DocumentProposalOpsPayload, ErrorCode } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { AppError } from '@/common/errors/app-error.ts';
import { documentHash } from '@/modules/document/document-hash.ts';
import { stagePlanningClone } from '@/modules/planning-proposal/planning-stage-clone.ts';
import { computeProposalTargetHashes } from '@/modules/planning-proposal/planning-target-hashes.ts';

function makePrdDoc(): { doc: Y.Doc; existingRowId: string } {
  const doc = new Y.Doc();
  ensureSchemaVersion(doc);
  seedPrd(doc, {
    docName: '테스트 PRD',
    docNumber: 'PRD-001',
    version: '1.0',
    author: '테스터',
    writtenOn: '2026-12-27',
    reviewer: '',
    product: 'Polaris',
    platform: 'Web',
  });
  const existingRowId = addPrdRow(doc, 'functional');
  setPrdCell(doc, { rowId: existingRowId, column: 'title' }, '기존 요구사항');
  return { doc, existingRowId };
}

describe('stagePlanningClone', () => {
  it('directPayload만 있으면 제자리에서 검증 후 null을 반환한다', () => {
    const { doc, existingRowId } = makePrdDoc();
    try {
      const directPayload: DocumentProposalOpsPayload = {
        version: 1,
        kind: 'prd',
        ops: [
          {
            op: 'update_row',
            rowId: existingRowId,
            cells: { title: '직접 수정됨' },
          },
        ],
      };
      const staged = stagePlanningClone({
        workDoc: doc,
        baseRev: 'base-rev',
        directPayload,
        proposedPayload: null,
      });
      expect(staged).toBeNull();
      expect(checkDocument(doc, 'prd').ok).toBe(true);
    } finally {
      doc.destroy();
    }
  });

  it('proposedPayload만 있으면 기준 앵커 해시와 변경 요약을 담아 반환한다', () => {
    const { doc, existingRowId } = makePrdDoc();
    try {
      const proposedPayload: DocumentProposalOpsPayload = {
        version: 1,
        kind: 'prd',
        ops: [
          {
            op: 'update_row',
            rowId: existingRowId,
            cells: { title: '제안 수정' },
          },
        ],
      };
      const staged = stagePlanningClone({
        workDoc: doc,
        baseRev: 'base-rev-1',
        directPayload: null,
        proposedPayload: () => proposedPayload,
      });
      expect(staged).not.toBeNull();
      expect(staged?.baseRev).toBe('base-rev-1');
      expect(staged?.baseAnchorHashes[`item:${existingRowId}`]).toBeDefined();
      expect(staged?.changes).toHaveLength(1);
    } finally {
      doc.destroy();
    }
  });

  it('혼합 요청에서는 direct 반영 뒤의 해시와 앵커 해시를 proposal 기준으로 계산한다', () => {
    const { doc, existingRowId } = makePrdDoc();
    const expectedDoc = new Y.Doc();
    try {
      Y.applyUpdate(expectedDoc, Y.encodeStateAsUpdate(doc));
      const directPayload: DocumentProposalOpsPayload = {
        version: 1,
        kind: 'prd',
        ops: [
          {
            op: 'update_row',
            rowId: existingRowId,
            cells: { title: '먼저 반영된 제목' },
          },
        ],
      };
      setPrdCell(
        expectedDoc,
        { rowId: existingRowId, column: 'title' },
        '먼저 반영된 제목',
      );
      const checkedAfterDirect = checkDocument(expectedDoc, 'prd');
      if (!checkedAfterDirect.ok) {
        throw new Error('fixture invalid');
      }
      const expectedDirectRev = documentHash(checkedAfterDirect.content);

      const proposedPayload: DocumentProposalOpsPayload = {
        version: 1,
        kind: 'prd',
        ops: [
          {
            op: 'update_row',
            rowId: existingRowId,
            cells: { title: '그 다음 제안 제목' },
          },
        ],
      };
      const staged = stagePlanningClone({
        workDoc: doc,
        baseRev: 'old-rev',
        directPayload,
        proposedPayload: () => proposedPayload,
      });
      expect(staged?.baseRev).toBe(expectedDirectRev);
      expect(staged?.baseAnchorHashes).toEqual(
        computeProposalTargetHashes(expectedDoc, proposedPayload),
      );
      expect(staged?.changes[0]?.before).toContain('먼저 반영된 제목');
    } finally {
      doc.destroy();
      expectedDoc.destroy();
    }
  });

  it('검증 실패 시 DocumentValidationFailed와 extensions.errors를 던진다', () => {
    const { doc } = makePrdDoc();
    try {
      doc.getMap('meta').set('schemaVersion', 'invalid-version');
      const directPayload: DocumentProposalOpsPayload = {
        version: 1,
        kind: 'prd',
        ops: [
          {
            op: 'add_row',
            table: 'functional',
            cells: { title: '새 요구사항' },
          },
        ],
      };
      let thrown: unknown;
      try {
        stagePlanningClone({
          workDoc: doc,
          baseRev: null,
          directPayload,
          proposedPayload: null,
        });
      } catch (err) {
        thrown = err;
      }
      expect(thrown).toBeInstanceOf(AppError);
      const appError = thrown as AppError;
      expect(appError.code).toBe(ErrorCode.DocumentValidationFailed);
      expect(Array.isArray(appError.extensions.errors)).toBe(true);
    } finally {
      doc.destroy();
    }
  });
});
