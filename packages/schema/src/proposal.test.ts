import { describe, expect, it } from 'vitest';
import {
  classifyPlanningOpKind,
  DocumentProposalOpsPayload,
  ProposalOpKind,
} from './proposal.ts';

const ID = '01950000-0000-7000-8000-000000000001';

describe('planning proposal schema', () => {
  it('classifies add/delete/edit ops accurately', () => {
    expect(classifyPlanningOpKind('add_row')).toBe(ProposalOpKind.enum.create);
    expect(classifyPlanningOpKind('add_feature')).toBe(
      ProposalOpKind.enum.create,
    );
    expect(classifyPlanningOpKind('delete_node')).toBe(
      ProposalOpKind.enum.delete,
    );
    expect(classifyPlanningOpKind('delete_items')).toBe(
      ProposalOpKind.enum.delete,
    );
    expect(classifyPlanningOpKind('set_info')).toBe(ProposalOpKind.enum.edit);
    expect(classifyPlanningOpKind('update_section')).toBe(
      ProposalOpKind.enum.edit,
    );
    expect(classifyPlanningOpKind('rename_column')).toBe(
      ProposalOpKind.enum.edit,
    );
  });

  it('validates discriminated payloads per planning kind without collisions', () => {
    const prd = DocumentProposalOpsPayload.safeParse({
      version: 1,
      kind: 'prd',
      ops: [{ op: 'add_row', table: 'functional', cells: { title: '로그인' } }],
    });
    expect(prd.success).toBe(true);

    const policy = DocumentProposalOpsPayload.safeParse({
      version: 1,
      kind: 'policy',
      ops: [{ op: 'add_row', tableId: ID }],
    });
    expect(policy.success).toBe(true);

    const bad = DocumentProposalOpsPayload.safeParse({
      version: 1,
      kind: 'policy',
      ops: [{ op: 'add_row', table: 'functional' }],
    });
    expect(bad.success).toBe(false);
  });
});
