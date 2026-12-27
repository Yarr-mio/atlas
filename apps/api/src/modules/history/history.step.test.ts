import {
  DEV_DOC_DOCUMENT_TYPE,
  DOC_SCHEMA_VERSION,
  type DocumentContent,
} from '@polaris/schema';
import { describe, expect, it, vi } from 'vitest';
import type { RealtimeBus } from '@/infra/realtime/index.ts';
import type {
  StoreInput,
  StoreStepInput,
  StoreTx,
} from '@/modules/document/document-store-steps.ts';
import { HistoryStep } from '@/modules/history/history.step.ts';
import { recordsHistory } from '@/modules/history/records-history.ts';

function makeInput(
  overrides: Partial<StoreInput> = {},
  previousState: Uint8Array | null = null,
): StoreStepInput {
  const content: DocumentContent = {
    meta: { schemaVersion: DOC_SCHEMA_VERSION },
    items: {},
    links: {},
    markdown: '## 개요\n새 본문\n',
  };
  return {
    target: {
      workspaceId: 'ws-1',
      projectId: 'proj-1',
      documentId: 'doc-1',
      documentType: DEV_DOC_DOCUMENT_TYPE,
    },
    content,
    fixedAnchors: [],
    state: new Uint8Array(),
    authors: [],
    previousState,
    ...overrides,
  };
}

describe('HistoryStep', () => {
  const bus = { publish: vi.fn() } as unknown as RealtimeBus;
  const step = new HistoryStep(recordsHistory, bus);

  it('needsPreviousState는 previousContent 전달 여부와 이력 기록 대상에 따라 결정한다', () => {
    const devDocInput = makeInput();
    expect(step.needsPreviousState(devDocInput)).toBe(true);

    const devDocWithPrevious = makeInput({
      meta: {
        previousContent: {
          meta: { schemaVersion: DOC_SCHEMA_VERSION },
          items: {},
          links: {},
          markdown: '## 개요\n이전 본문\n',
        },
      },
    });
    expect(step.needsPreviousState(devDocWithPrevious)).toBe(false);

    const planningInput = makeInput({
      target: {
        workspaceId: 'ws-1',
        projectId: 'proj-1',
        documentId: 'doc-2',
        documentType: 'prd',
      },
    });
    expect(step.needsPreviousState(planningInput)).toBe(false);

    const planningWithInverse = makeInput({
      target: {
        workspaceId: 'ws-1',
        projectId: 'proj-1',
        documentId: 'doc-2',
        documentType: 'prd',
      },
      meta: { inverseOps: { version: 1, ops: [] } },
    });
    expect(step.needsPreviousState(planningWithInverse)).toBe(true);
  });

  it('previousState가 null이어도 meta.previousContent로 변경 요약을 기록한다', async () => {
    const create = vi
      .fn<(args: { data: { summary: unknown } }) => Promise<{ id: string }>>()
      .mockResolvedValue({ id: 'change-1' });
    const onChangeCreated = vi.fn();
    const tx = {
      documentChange: { create },
      documentChangeActor: {
        createMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      agentGrant: { findMany: vi.fn().mockResolvedValue([]) },
    } as unknown as StoreTx;

    const input = makeInput(
      {
        meta: {
          actor: { userId: 'user-1', viaGrantId: null },
          previousContent: {
            meta: { schemaVersion: DOC_SCHEMA_VERSION },
            items: {},
            links: {},
            markdown: '## 개요\n이전 본문\n',
          },
          onChangeCreated,
        },
      },
      null,
    );

    await step.run(input, tx);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0]?.[0]?.data?.summary).toEqual({
      items: [],
      sections: [{ title: '개요', kind: 'updated' }],
    });
    expect(onChangeCreated).toHaveBeenCalledWith('change-1');
  });
});
