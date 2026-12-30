import {
  addPolicyRow,
  addPolicyTable,
  canonicalJson,
  DocShare,
  ensureSchemaVersion,
  selectPolicyTable,
  setPolicyCell,
} from '@polaris/doc-model';
import { PlanningKind } from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { buildOpsPayload } from '@/modules/planning-proposal/planning-ops-dispatcher.ts';
import { computeProposalTargetHashes } from '@/modules/planning-proposal/planning-target-hashes.ts';
import { contentHash } from '@/modules/projection/content-hash.ts';

const ROWS = 20;

describe('정책 셀의 기준 해시', () => {
  it('셀이 여럿이어도 표를 한 번만 읽고, 이미 저장된 제안과 같은 값을 낸다', () => {
    const doc = new Y.Doc();
    ensureSchemaVersion(doc);
    const { tableId } = addPolicyTable(doc, {
      title: '환불',
      at: { x: 0, y: 0 },
    });
    for (let count = 1; count < ROWS; count += 1) {
      addPolicyRow(doc, tableId);
    }
    const { rows, columns } = selectPolicyTable(doc, tableId)!;
    const columnId = columns[1]!.id;
    const [first, blank] = rows;
    setPolicyCell(doc, { rowId: first!.id, columnId }, '7일');

    const hashesOf = (count: number) => {
      const entries = vi.spyOn(doc.getMap(DocShare.Items), 'entries');
      const hashes = computeProposalTargetHashes(
        doc,
        buildOpsPayload(
          PlanningKind.enum.policy,
          rows.slice(0, count).map(({ id }) => ({
            op: 'set_cell',
            rowId: id,
            columnId,
            value: '14일',
          })),
        ),
      );
      const scans = entries.mock.calls.length;
      entries.mockRestore();
      return { hashes, scans };
    };
    const { hashes, scans } = hashesOf(ROWS);
    expect(scans).toBe(hashesOf(1).scans);
    const stored = (text: string) =>
      contentHash(canonicalJson({ deleted: false, text }));
    expect(hashes[`policy:cell:${first!.id}:${columnId}`]).toBe(stored('7일'));
    expect(hashes[`policy:cell:${blank!.id}:${columnId}`]).toBe(stored(''));
  });
});
