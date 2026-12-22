import type { DevDocTree } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { fakeBranch, fakeDoc } from '@/shared/testing/fake-dev-docs';
import { wikilinkTargets } from '@/features/dev-docs/lib/wikilink-targets';

describe('위키링크 대상 · 경로(I02)', () => {
  it('공통 문서는 `공통`, 폴더 문서는 `브랜치/카테고리`, 고정 문서 이름은 한 번만', () => {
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
    const { targets, ids } = wikilinkTargets(tree);
    expect(targets).toEqual([
      { name: 'ERD', path: '공통' },
      { name: '2026-12-22-계획', path: 'feat/21-chat-api/Plan' },
      { name: 'API 명세', path: '공통' },
      { name: '아키텍처 개요', path: '공통' },
      { name: '환경 · 배포', path: '공통' },
    ]);
    expect(ids.get('2026-12-22-계획')).toBe(plan.id);
  });
});
