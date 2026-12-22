import { describe, expect, it } from 'vitest';
import { devDocCrumbs } from '@/features/dev-docs/lib/path';

describe('상단 바 경로 칸 (D2)', () => {
  const branch = {
    id: crypto.randomUUID(),
    name: 'feat/21-chat-api',
    slug: 'feat-21-chat-api',
    status: 'active' as const,
  };
  const repository = {
    id: crypto.randomUUID(),
    alias: 'BE',
    fullName: 'org/atlas-api',
  };

  it('레포가 2개 이상이면 별칭 · 브랜치 폴더 · 카테고리, 1개 이하면 별칭을 뺀다', () => {
    const head = { branch, category: 'design' as const, repository };
    expect(devDocCrumbs(head, true)).toEqual([
      'BE',
      'feat-21-chat-api',
      'Design',
    ]);
    expect(devDocCrumbs(head, false)).toEqual(['feat-21-chat-api', 'Design']);
  });

  it('공통 문서는 `공통 문서` 하나', () => {
    expect(
      devDocCrumbs({ branch: null, category: null, repository: null }, true),
    ).toEqual(['공통 문서']);
  });
});
