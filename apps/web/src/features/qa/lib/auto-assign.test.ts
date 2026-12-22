import type { IssueLink, LinkTarget } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  linksMatchDocs,
  linksMatchTargets,
  mergeAutoAssignees,
  uniqueIds,
} from '@/features/qa/lib/auto-assign';

const HANEUL = '0193f6b0-0000-7000-8000-000000000001';
const SEOYEON = '0193f6b0-0000-7000-8000-000000000002';
const DOC = '0193f6b0-0000-7000-8000-0000000000d1';
const ITEM = '0193f6b0-0000-7000-8000-0000000000a1';

const TARGET: LinkTarget = {
  documentId: DOC,
  itemKey: ITEM,
  documentKind: 'prd',
  kind: 'requirement',
  label: '로그인',
  code: 'FR-01',
  deleted: false,
};

const PLANNING_LINK: IssueLink = {
  kind: 'planning',
  id: '0193f6b0-0000-7000-8000-0000000000b1',
  deleted: false,
  target: TARGET,
};

const DOC_LINK: IssueLink = {
  kind: 'dev_doc',
  id: '0193f6b0-0000-7000-8000-0000000000b2',
  deleted: false,
  devDocId: DOC,
  title: '로그인 API',
};

describe('mergeAutoAssignees', () => {
  it('자동 담당을 더하고, 뺀 사람은 다시 넣지 않는다', () => {
    expect(mergeAutoAssignees([HANEUL], [SEOYEON], new Set())).toEqual([
      HANEUL,
      SEOYEON,
    ]);
    expect(mergeAutoAssignees([HANEUL], [SEOYEON], new Set([SEOYEON]))).toEqual(
      [HANEUL],
    );
  });
});

describe('linksMatchTargets', () => {
  it('같은 기획 항목 연결만 맞춘다', () => {
    expect(linksMatchTargets([PLANNING_LINK], [TARGET])).toBe(true);
    expect(linksMatchTargets([DOC_LINK], [TARGET])).toBe(false);
  });
});

describe('linksMatchDocs', () => {
  it('같은 개발 문서 연결만 맞춘다', () => {
    expect(linksMatchDocs([DOC_LINK], new Set([DOC]))).toBe(true);
    expect(linksMatchDocs([PLANNING_LINK], new Set([DOC]))).toBe(false);
  });
});

describe('uniqueIds', () => {
  it('같은 id는 한 번만 남긴다', () => {
    expect(uniqueIds([HANEUL, SEOYEON, HANEUL])).toEqual([HANEUL, SEOYEON]);
  });
});
