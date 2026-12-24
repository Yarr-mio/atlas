import { describe, expect, it } from 'vitest';
import { devDocTreeView } from '@/features/dev-docs/lib/tree';
import {
  fakeBranch,
  fakeDoc,
  fakeRepository,
} from '@/shared/testing/fake-dev-docs';

const FE = fakeRepository('FE', 'org/atlas-web');
const BE = fakeRepository('BE', 'org/atlas-api');

describe('개발 문서 트리 모양', () => {
  it('레포가 1개 이하면 머리 없는 묶음 하나', () => {
    const view = devDocTreeView({
      common: [],
      repositories: [FE],
      branches: [fakeBranch('feat/1-a', { repository: FE })],
    });
    expect(view.split).toBe(false);
    expect(view.groups).toHaveLength(1);
    expect(view.groups[0]?.repository).toBeNull();
    expect(view.groups[0]?.branches).toHaveLength(1);
  });

  it('레포가 2개 이상이면 레포별로 나누고 해제된 레포 폴더는 레포 없음으로', () => {
    const view = devDocTreeView({
      common: [],
      repositories: [FE, BE],
      branches: [
        fakeBranch('feat/12-saved-list', { repository: FE }),
        fakeBranch('feat/21-chat-api', { repository: BE }),
        fakeBranch('old', { repository: null }),
      ],
    });
    expect(view.split).toBe(true);
    expect(view.groups.map(({ repository }) => repository?.alias)).toEqual([
      'FE',
      'BE',
      undefined,
    ]);
    expect(view.groups[2]?.branches[0]?.branch.name).toBe('old');
  });

  it('보관 폴더는 숨기고 카테고리는 문서 있는 것만 정해진 순서로', () => {
    const view = devDocTreeView({
      common: [],
      repositories: [],
      branches: [
        fakeBranch('feat/1-a', {
          docs: [
            fakeDoc('work_log', '2026-12-02-b'),
            fakeDoc('design', '2026-12-02-z'),
            fakeDoc('design', '2026-12-01-a'),
          ],
        }),
        fakeBranch('feat/2-archived', { archived: true }),
      ],
    });
    const [branch] = view.groups[0]?.branches ?? [];
    expect(view.groups[0]?.branches).toHaveLength(1);
    expect(branch?.categories.map(({ category }) => category)).toEqual([
      'design',
      'work_log',
    ]);
    expect(branch?.categories[0]?.docs.map(({ fileName }) => fileName)).toEqual(
      ['2026-12-01-a', '2026-12-02-z'],
    );
  });

  it('보관 폴더는 보기를 켤 때만, 레포를 고르면 그 레포 묶음만', () => {
    const tree = {
      common: [],
      repositories: [FE, BE],
      branches: [
        fakeBranch('feat/fe', { repository: FE }),
        fakeBranch('feat/be', { repository: BE }),
        fakeBranch('old', { repository: BE, archived: true }),
      ],
    };
    const names = (view: ReturnType<typeof devDocTreeView>) =>
      view.groups.flatMap(({ branches }) =>
        branches.map(({ branch }) => branch.name),
      );
    expect(names(devDocTreeView(tree))).toEqual(['feat/fe', 'feat/be']);
    expect(names(devDocTreeView(tree, { showArchived: true }))).toContain(
      'old',
    );
    const onlyBe = devDocTreeView(tree, { repositoryIds: [BE.id] });
    expect(onlyBe.groups.map(({ repository }) => repository?.alias)).toEqual([
      'BE',
    ]);
    const both = devDocTreeView(tree, { repositoryIds: [BE.id, FE.id] });
    expect(names(both)).toEqual(['feat/fe', 'feat/be']);
    expect(
      names(devDocTreeView(tree, { repositoryIds: [crypto.randomUUID()] })),
    ).toEqual(['feat/fe', 'feat/be']);
  });

  it('주소로 고른 폴더는 보관되거나 레포 필터에 걸려도 보인다', () => {
    const old = fakeBranch('feat/old', { repository: BE, archived: true });
    const tree = {
      common: [],
      repositories: [FE, BE],
      branches: [fakeBranch('feat/1-a', { repository: FE }), old],
    };
    const shown = (focusedBranchId?: string) =>
      devDocTreeView(tree, { repositoryIds: [FE.id], focusedBranchId })
        .groups.flatMap(({ branches }) => branches)
        .map(({ branch }) => branch.name);
    expect(shown()).toEqual(['feat/1-a']);
    expect(shown(old.id)).toEqual(['feat/1-a', 'feat/old']);
  });
});
