import {
  type DocumentInverseOp,
  ErrorCode,
  PlanningWritePolicy,
} from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { assertAgentMayRevert } from '@/modules/document/agent-revert-policy.ts';

const { propose_edits, propose_creates } = PlanningWritePolicy.enum;
const ID = '3f0a4c4e-58f7-4d5b-9b1e-0c5f0f2b7a11';
const paragraph = (text: string) => ({
  type: 'paragraph',
  content: text === '' ? [] : [{ type: 'text', text }],
});
const seededHeading = {
  type: 'heading',
  attrs: { level: 4 },
  content: [{ type: 'text', text: '포함 범위' }],
};

const FILLED_BLANKS: [string, DocumentInverseOp][] = [
  [
    'PRD 절',
    {
      kind: 'prd_section_restore',
      sectionId: ID,
      previousBlocks: [seededHeading, paragraph('')],
      afterBlocks: [seededHeading, paragraph('새 글')],
    },
  ],
  [
    '문서 정보',
    {
      kind: 'prd_info_restore',
      field: 'reviewer',
      previousValue: '',
      afterValue: '검토자',
    },
  ],
  [
    '정책 셀',
    {
      kind: 'policy_cell_restore',
      rowId: ID,
      columnId: ID,
      previousText: '',
      afterText: '7일 이내',
    },
  ],
  [
    '항목 칸',
    {
      kind: 'ydoc_item_restore',
      itemId: ID,
      previousFields: { type: 'flow', title: '가입' },
      afterFields: { type: 'flow', title: '가입', purpose: '계정 만들기' },
    },
  ],
];

const CHANGED: [string, DocumentInverseOp][] = [
  [
    '내용이 있던 PRD 절',
    {
      kind: 'prd_section_restore',
      sectionId: ID,
      previousBlocks: [paragraph('이전')],
      afterBlocks: [paragraph('이전'), paragraph('덧붙임')],
    },
  ],
  [
    '내용이 있던 항목 칸',
    {
      kind: 'ydoc_item_restore',
      itemId: ID,
      previousFields: { type: 'flow', title: '가입' },
      afterFields: { type: 'flow', title: '회원 가입' },
    },
  ],
  [
    '지운 항목',
    {
      kind: 'ydoc_item_restore',
      itemId: ID,
      previousFields: { type: 'flow', title: '가입' },
      afterFields: { type: 'flow', title: '가입', deleted: true },
    },
  ],
  [
    '바꾼 뒤의 값을 적지 않은 예전 기록',
    { kind: 'prd_info_restore', field: 'reviewer', previousValue: '' },
  ],
];

const mayRevert = (
  policy: PlanningWritePolicy,
  ...ops: DocumentInverseOp[]
) => {
  try {
    assertAgentMayRevert({
      userId: 'me',
      docType: 'prd',
      policy,
      ops,
      authors: [{ userId: 'me', viaGrantId: 'grant' }],
    });
    return true;
  } catch (error) {
    expect(error).toMatchObject({ code: ErrorCode.AgentPolicyDenied });
    return false;
  }
};

describe('에이전트 되돌리기도 같은 기준으로 추가와 수정을 가른다 (#517)', () => {
  it.each(FILLED_BLANKS)('빈 %s을(를) 채운 변경은 추가다', (_name, op) => {
    expect(mayRevert(propose_edits, op)).toBe(true);
    expect(mayRevert(propose_creates, op)).toBe(false);
  });

  it.each(CHANGED)('%s 변경은 수정이다', (_name, op) => {
    expect(mayRevert(propose_edits, op)).toBe(false);
    expect(mayRevert(propose_creates, op)).toBe(true);
  });

  it('처음 정한 시작 화면은 추가, 다른 프레임에서 옮긴 시작 화면은 수정이다 (#518)', () => {
    const startMoved = (
      name: string,
      { from, to }: { from: boolean; to: boolean },
    ): DocumentInverseOp => {
      const fields = { type: 'frame', name };
      return {
        kind: 'ydoc_item_restore',
        itemId: ID,
        previousFields: from ? { ...fields, start: true } : fields,
        afterFields: to ? { ...fields, start: true } : fields,
      };
    };
    const gained = startMoved('로그인', { from: false, to: true });
    const lost = startMoved('홈', { from: true, to: false });

    expect(mayRevert(propose_edits, gained)).toBe(true);
    expect(mayRevert(propose_creates, gained)).toBe(false);
    expect(mayRevert(propose_edits, lost, gained)).toBe(false);
    expect(mayRevert(propose_creates, lost, gained)).toBe(true);
  });
});
