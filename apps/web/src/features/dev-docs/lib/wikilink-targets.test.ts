import type { DevDocTree } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  fakeBranch,
  fakeDoc,
  fakeRepository,
} from '@/shared/testing/fake-dev-docs';
import { wikilinkTargets } from '@/features/dev-docs/lib/wikilink-targets';

describe('위키링크 대상 · 경로(I02)', () => {
  it('공통 문서는 `공통 문서`, 폴더 문서는 상단 경로처럼 `폴더 slug / 카테고리`, 고정 문서 이름은 한 번만', () => {
    const plan = fakeDoc('plan', '2026-12-22-계획');
    const tree: DevDocTree = {
      common: [
        {
          id: crypto.randomUUID(),
          kind: 'erd',
          title: 'ERD',
          fileName: 'ERD',
          assigneeIds: [],
          status: null,
        },
      ],
      repositories: [],
      branches: [fakeBranch('feat/21-chat-api', { docs: [plan] })],
    };
    const { targets, ids } = wikilinkTargets(tree, undefined);
    expect(targets).toEqual([
      { name: 'ERD', path: '공통 문서' },
      { name: '2026-12-22-계획', path: 'feat-21-chat-api / Plan' },
      { name: 'API 명세', path: '공통 문서' },
      { name: '아키텍처 개요', path: '공통 문서' },
      { name: '환경 · 배포', path: '공통 문서' },
    ]);
    expect(ids.get('2026-12-22-계획')).toBe(plan.id);
  });

  it('레포가 2개 이상이면 경로 앞에 별칭을 붙여 같은 브랜치 이름을 가른다', () => {
    const fe = fakeRepository('FE', 'org/atlas-web');
    const be = fakeRepository('BE', 'org/atlas-api');
    const tree: DevDocTree = {
      common: [],
      repositories: [fe, be],
      branches: [
        fakeBranch('feat/x', {
          repository: fe,
          docs: [fakeDoc('design', 'fe-설계')],
        }),
        fakeBranch('feat/x', {
          repository: be,
          docs: [fakeDoc('design', 'be-설계')],
        }),
      ],
    };
    const paths = wikilinkTargets(tree, undefined).targets.slice(0, 2);
    expect(paths).toEqual([
      { name: 'fe-설계', path: 'FE / feat-x / Design' },
      { name: 'be-설계', path: 'BE / feat-x / Design' },
    ]);
  });

  it('고정 문서에만 `#` 뒤에 쓸 수 있는 이름을 붙이고, 못 불러왔으면 붙이지 않는다', () => {
    const names = { docs: [{ fileName: 'API 명세', names: ['POST /saves'] }] };
    const itemsOf = (loaded: typeof names | undefined) =>
      wikilinkTargets(undefined, loaded).targets.flatMap(({ name, items }) =>
        items ? [[name, [...items]]] : [],
      );
    expect(itemsOf(names)).toEqual([['API 명세', ['POST /saves']]]);
    expect(itemsOf(undefined)).toEqual([]);
  });
});
