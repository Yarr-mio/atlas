import { describe, expect, it } from 'vitest';
import {
  devDocCrumbs,
  devDocPathSegments,
  fileNamePreview,
} from '@/features/dev-docs/lib/path';

const HEAD = {
  branch: {
    id: '0193a000-0000-7000-8000-000000000001',
    name: 'feat/21-chat-api',
    slug: 'feat-21-chat-api',
    status: 'active' as const,
  },
  category: 'plan' as const,
  fileName: '2026-11-24-계획',
  repository: {
    id: '0193a000-0000-7000-8000-000000000002',
    alias: 'BE',
    fullName: 'org/atlas-api',
  },
};

describe('문서 경로 칸', () => {
  it('레포가 2개 이상이면 별칭을 앞에 붙인다', () => {
    expect(devDocPathSegments(HEAD, true)).toEqual([
      'BE',
      'feat-21-chat-api',
      'Plan',
      '2026-11-24-계획',
    ]);
    expect(devDocPathSegments({ ...HEAD, repository: null }, true)[0]).toBe(
      '레포 없음',
    );
  });

  it('아니면 브랜치 폴더부터', () => {
    expect(devDocPathSegments(HEAD, false)).toEqual([
      'feat-21-chat-api',
      'Plan',
      '2026-11-24-계획',
    ]);
  });
});

describe('파일명 미리보기', () => {
  it('서울 날짜 · 제목 slug로 만든다', () => {
    expect(
      fileNamePreview({
        repositoryAlias: 'FE',
        branchSlug: 'feat-12-saved-list',
        category: 'work_log',
        title: '세션 저장 구현',
        now: new Date('2026-11-25T03:00:00Z'),
      }),
    ).toBe('FE / feat-12-saved-list / Work-log / 2026-11-25-세션-저장-구현');
  });
});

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
