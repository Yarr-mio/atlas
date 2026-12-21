import type { DevDocProperties } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { devDocFrontmatter } from '@/modules/dev-doc/dev-doc-frontmatter.ts';

const BRANCH_DOC: DevDocProperties = {
  devDocId: '00000000-0000-4000-8000-000000000001',
  kind: 'markdown',
  repository: {
    id: '00000000-0000-4000-8000-000000000002',
    alias: 'web',
    fullName: 'yarr/atlas',
  },
  branch: {
    id: '00000000-0000-4000-8000-000000000003',
    name: 'feat/login',
    slug: 'feat-login',
    status: 'active',
  },
  category: 'plan',
  date: '2026-12-22',
  statusApplies: true,
  status: 'in_progress',
  tags: ['인증', 'a: b'],
  assignees: { scope: 'folder', people: [] },
};

describe('내보내기 frontmatter(D-3)', () => {
  it('브랜치 폴더 문서는 시스템 속성 + 상태 · 태그를 붙인다', () => {
    expect(devDocFrontmatter('ATLAS', BRANCH_DOC)).toBe(
      [
        '---',
        'project: "ATLAS"',
        'repository: "yarr/atlas"',
        'branch: "feat/login"',
        'category: "plan"',
        'date: "2026-12-22"',
        'status: "in_progress"',
        'tags: ["인증", "a: b"]',
        '---',
        '',
      ].join('\n'),
    );
  });

  it('공통 고정 문서는 종류를 쓰고 상태가 없다', () => {
    const frontmatter = devDocFrontmatter('ATLAS', {
      ...BRANCH_DOC,
      kind: 'erd',
      repository: null,
      branch: null,
      category: null,
      date: null,
      statusApplies: false,
      status: null,
      tags: [],
    });
    expect(frontmatter).toBe(
      [
        '---',
        'project: "ATLAS"',
        'kind: "erd"',
        'date: null',
        'tags: []',
        '---',
        '',
      ].join('\n'),
    );
  });
});
