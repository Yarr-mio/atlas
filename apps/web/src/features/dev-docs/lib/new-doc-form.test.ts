import { describe, expect, it } from 'vitest';
import {
  initialNewDevDocForm,
  locationOptions,
  NewDocLocation,
  newDocPathPreview,
  newDocRequest,
} from '@/features/dev-docs/lib/new-doc-form';
import { fakeBranch, fakeRepository } from '@/shared/testing/fake-dev-docs';

const FE = fakeRepository('FE', 'org/atlas-web');
const BE = fakeRepository('BE', 'org/atlas-api');
const FE_BRANCH = fakeBranch('feat/12-saved-list', { repository: FE });
const TREE = { common: [], repositories: [FE, BE], branches: [FE_BRANCH] };
const ONE_REPO = { common: [], repositories: [FE], branches: [FE_BRANCH] };
/** 서울 2026-11-25 */
const NOW = new Date('2026-11-25T03:00:00Z');

describe('새 문서 창 값(D03)', () => {
  it('위치 칸은 공통 문서 → 폴더(레포 2개 이상이면 별칭) → 새 브랜치 폴더', () => {
    expect(locationOptions(TREE).map(({ label }) => label)).toEqual([
      '공통 문서',
      'FE · feat/12-saved-list',
      '새 브랜치 폴더…',
    ]);
    expect(locationOptions(ONE_REPO)[1]?.label).toBe('feat/12-saved-list');
  });

  it('처음엔 첫 폴더를 고르고, 제목이 있으면 폴더 id로 보낸다', () => {
    const form = { ...initialNewDevDocForm(TREE), title: ' 저장 목록 ' };
    expect(form.location).toBe(FE_BRANCH.id);
    expect(newDocRequest(TREE, form)).toEqual({
      common: false,
      input: { branchId: FE_BRANCH.id, category: 'design', title: '저장 목록' },
    });
    expect(newDocPathPreview(TREE, form, NOW)).toBe(
      'FE/feat-12-saved-list/Design/2026-11-25-저장-목록',
    );
  });

  it('공통 문서는 카테고리 없이 제목만 보내고 미리보기는 공통/', () => {
    const form = {
      ...initialNewDevDocForm(TREE, true),
      title: '주간 회의록',
    };
    expect(form.location).toBe(NewDocLocation.Common);
    expect(newDocRequest(TREE, form)).toEqual({
      common: true,
      input: { title: '주간 회의록' },
    });
    expect(newDocPathPreview(TREE, form, NOW)).toBe(
      '공통/2026-11-25-주간-회의록',
    );
  });

  it('새 브랜치 폴더는 레포 2개 이상이면 고르기 전까지 보내지 않는다(결정 6)', () => {
    const form = {
      ...initialNewDevDocForm(TREE),
      location: NewDocLocation.NewBranch,
      branchName: 'feat/21-chat-api',
      category: 'work_log' as const,
      title: '분석',
    };
    expect(form.repositoryId).toBe('');
    expect(newDocRequest(TREE, form)).toBeNull();
    const picked = { ...form, repositoryId: BE.id };
    expect(newDocRequest(TREE, picked)).toEqual({
      common: false,
      input: {
        branchName: 'feat/21-chat-api',
        repositoryId: BE.id,
        category: 'work_log',
        title: '분석',
      },
    });
    expect(newDocPathPreview(TREE, picked, NOW)).toBe(
      'BE/feat-21-chat-api/Work-log/2026-11-25-분석',
    );
  });

  it('레포가 하나면 새 폴더의 레포는 서버가 정한다', () => {
    const form = {
      ...initialNewDevDocForm(ONE_REPO),
      location: NewDocLocation.NewBranch,
      branchName: 'fix/30-login',
      title: '원인',
    };
    expect(newDocRequest(ONE_REPO, form)).toEqual({
      common: false,
      input: { branchName: 'fix/30-login', category: 'design', title: '원인' },
    });
    expect(newDocPathPreview(ONE_REPO, form, NOW)).toBe(
      'fix-30-login/Design/2026-11-25-원인',
    );
  });

  it('빈 제목 · 잘못된 브랜치 이름이면 보내지 않는다', () => {
    const form = initialNewDevDocForm(ONE_REPO);
    expect(newDocRequest(ONE_REPO, form)).toBeNull();
    expect(
      newDocRequest(ONE_REPO, {
        ...form,
        location: NewDocLocation.NewBranch,
        branchName: '/bad',
        title: '제목',
      }),
    ).toBeNull();
  });
});
