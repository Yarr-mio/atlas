import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DEV_DOC_FILTER,
  readDevDocFilter,
} from './dev-doc-properties.ts';

const REPO = '00000000-0000-4000-8000-000000000001';
const OTHER_REPO = '00000000-0000-4000-8000-000000000002';

describe('트리 필터 설정 읽기(D-8)', () => {
  it('여러 개 고른 지금 모양은 그대로 읽는다', () => {
    const saved = {
      mine: true,
      statuses: ['todo', 'done'],
      repositoryIds: [REPO, OTHER_REPO],
      showArchived: true,
      collapsedBranchIds: [REPO],
      collapsedCategories: [{ branchId: REPO, category: 'plan' }],
    };
    expect(readDevDocFilter(saved)).toEqual(saved);
  });

  it('카테고리 접기가 생기기 전(W13-fix3)에 저장한 설정도 그대로 읽는다', () => {
    const before = {
      mine: false,
      statuses: ['done'],
      repositoryIds: [],
      showArchived: false,
      collapsedBranchIds: [OTHER_REPO],
    };
    expect(readDevDocFilter(before)).toEqual({
      ...before,
      collapsedCategories: [],
    });
  });

  it('옛 한 개짜리 설정(status · repositoryId)은 하나짜리 목록으로 읽는다', () => {
    expect(
      readDevDocFilter({
        mine: true,
        status: 'in_progress',
        repositoryId: REPO,
        showArchived: false,
      }),
    ).toEqual({
      mine: true,
      statuses: ['in_progress'],
      repositoryIds: [REPO],
      showArchived: false,
      collapsedBranchIds: [],
      collapsedCategories: [],
    });
    expect(
      readDevDocFilter({
        mine: false,
        status: null,
        repositoryId: null,
        showArchived: true,
      }),
    ).toEqual({ ...DEFAULT_DEV_DOC_FILTER, showArchived: true });
  });

  it('모양이 맞지 않거나 없으면 기본값', () => {
    expect(readDevDocFilter(undefined)).toEqual(DEFAULT_DEV_DOC_FILTER);
    expect(readDevDocFilter({ mine: 'yes' })).toEqual(DEFAULT_DEV_DOC_FILTER);
  });
});
