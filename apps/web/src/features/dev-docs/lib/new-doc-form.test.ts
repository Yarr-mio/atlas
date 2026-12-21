import { describe, expect, it } from 'vitest';
import {
  initialNewDevDocForm,
  newDevDocBody,
  NO_REPOSITORY,
  previewLocation,
  withRepository,
} from '@/features/dev-docs/lib/new-doc-form';
import { fakeBranch, fakeRepository } from '@/shared/testing/fake-dev-docs';

const FE = fakeRepository('FE', 'org/atlas-web');
const BE = fakeRepository('BE', 'org/atlas-api');
const FE_BRANCH = fakeBranch('feat/12-saved-list', { repository: FE });
const TREE = { common: [], repositories: [FE, BE], branches: [FE_BRANCH] };

describe('새 문서 창 값', () => {
  it('첫 레포의 첫 폴더를 고르고 제목이 있으면 폴더 id로 보낸다', () => {
    const form = { ...initialNewDevDocForm(TREE), title: ' 저장 목록 ' };
    expect(form.repositoryId).toBe(FE.id);
    expect(newDevDocBody(TREE, form)).toEqual({
      branchId: FE_BRANCH.id,
      category: 'design',
      title: '저장 목록',
    });
  });

  it('폴더가 없는 레포를 고르면 브랜치 이름과 레포로 보낸다', () => {
    const form = withRepository(TREE, initialNewDevDocForm(TREE), BE.id);
    expect(form.branchId).toBe('');
    const named = { ...form, branchName: 'feat/21-chat-api', title: '분석' };
    expect(newDevDocBody(TREE, named)).toEqual({
      branchName: 'feat/21-chat-api',
      repositoryId: BE.id,
      category: 'design',
      title: '분석',
    });
    expect(previewLocation(TREE, named)).toEqual({
      repositoryAlias: 'BE',
      branchSlug: 'feat-21-chat-api',
    });
  });

  it('레포 없음이면 repositoryId null, 레포가 1개 이하면 보내지 않는다', () => {
    const none = {
      ...withRepository(TREE, initialNewDevDocForm(TREE), NO_REPOSITORY),
      branchName: 'chore/x',
      title: '메모',
    };
    expect(newDevDocBody(TREE, none)).toMatchObject({ repositoryId: null });

    const single = { common: [], repositories: [FE], branches: [] };
    const form = {
      ...initialNewDevDocForm(single),
      branchName: 'main',
      title: '메모',
    };
    expect(newDevDocBody(single, form)).not.toHaveProperty('repositoryId');
  });

  it('제목이나 브랜치 이름이 비면 보낼 수 없다', () => {
    const empty = { common: [], repositories: [], branches: [] };
    const form = initialNewDevDocForm(empty);
    expect(newDevDocBody(empty, { ...form, title: '제목' })).toBeNull();
    expect(newDevDocBody(empty, { ...form, branchName: 'a' })).toBeNull();
  });
});
