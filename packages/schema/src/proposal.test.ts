import { describe, expect, it } from 'vitest';
import { DocumentProposalOpsPayload } from './proposal.ts';

const ID = '01950000-0000-7000-8000-000000000001';

describe('planning proposal schema', () => {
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
