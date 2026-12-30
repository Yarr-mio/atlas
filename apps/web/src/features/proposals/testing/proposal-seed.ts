import type {
  DocumentProposalList,
  RevertiblePlanningChangeList,
} from '@polaris/schema';

export const DOC_ID = '01950000-0000-7000-8000-000000000010';
export const PROP_OPEN_ID = '01950000-0000-7000-8000-000000000011';
export const PROP_CONFLICT_ID = '01950000-0000-7000-8000-000000000012';
export const CHANGE_ID = '01950000-0000-7000-8000-000000000013';
const USER_ID = '01950000-0000-7000-8000-000000000014';

/** 열린 제안 하나와 충돌한 제안 하나 */
export function seedProposals(): DocumentProposalList {
  return {
    openCount: 2,
    items: [
      {
        id: PROP_OPEN_ID,
        documentId: DOC_ID,
        kind: 'prd',
        status: 'open',
        intent: '결제 요구사항 추가',
        baseRev: 'rev-1',
        opsCount: 1,
        changes: [{ opKind: 'create', label: 'PRD 표 행 추가 (functional)' }],
        author: { userId: USER_ID, name: '효찬', via: 'Claude Code' },
        conflicted: false,
        conflictAnchors: [],
        conflictReasons: [],
        resolvedBy: null,
        resolvedAt: null,
        createdAt: '2026-12-24T00:00:00.000Z',
      },
      {
        id: PROP_CONFLICT_ID,
        documentId: DOC_ID,
        kind: 'prd',
        status: 'conflicted',
        intent: '충돌된 수정 제안',
        baseRev: 'rev-1',
        opsCount: 1,
        changes: [
          {
            opKind: 'edit',
            label: 'PRD 표 행 수정',
            targetLabel: 'FR-01 결제',
            before: '기존 요구사항',
            after: '변경된 요구사항',
          },
        ],
        author: { userId: USER_ID, name: '효찬', via: 'Claude Code' },
        conflicted: true,
        conflictAnchors: ['item:01950000-0000-7000-8000-000000000015'],
        conflictReasons: ["'FR-01 결제' 항목이 바뀌었습니다"],
        resolvedBy: null,
        resolvedAt: null,
        createdAt: '2026-12-24T00:01:00.000Z',
      },
    ],
  };
}

/** 되돌릴 수 있는 변경 하나 */
export function seedChanges(): RevertiblePlanningChangeList {
  return {
    items: [
      {
        changeId: CHANGE_ID,
        at: '2026-12-24T00:02:00.000Z',
        actors: [{ userId: USER_ID, name: '효찬', via: 'W14-05 Writer' }],
        opsCount: 1,
        revertedAt: null,
      },
    ],
  };
}
