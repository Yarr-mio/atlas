import type { DevDocProperties } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  addTag,
  systemRows,
} from '@/features/dev-docs/properties/lib/system-rows';

const BASE: DevDocProperties = {
  devDocId: crypto.randomUUID(),
  kind: 'markdown',
  repository: null,
  branch: {
    id: crypto.randomUUID(),
    name: 'feat/12-saved',
    slug: 'feat-12-saved',
    status: 'active',
  },
  category: 'work_log',
  date: '2026-12-22',
  statusApplies: true,
  status: null,
  tags: [],
  assignees: { scope: 'folder', people: [] },
};

describe('시스템 속성 줄', () => {
  it('맨 앞에 프로젝트, 브랜치 폴더 문서는 레포 · 브랜치 · 카테고리 · 날짜', () => {
    expect(systemRows(BASE, 'ATLAS')).toEqual([
      { label: '프로젝트', value: 'ATLAS' },
      { label: '레포', value: '레포 없음' },
      { label: '브랜치', value: 'feat/12-saved' },
      { label: '카테고리', value: 'Work-log' },
      { label: '날짜', value: '2026-12-22' },
    ]);
  });

  it('공통 고정 문서는 프로젝트 · 종류', () => {
    expect(
      systemRows(
        {
          ...BASE,
          kind: 'erd',
          branch: null,
          category: null,
          date: null,
        },
        'ATLAS',
      ),
    ).toEqual([
      { label: '프로젝트', value: 'ATLAS' },
      { label: '종류', value: 'ERD' },
    ]);
  });
});

describe('태그 더하기', () => {
  it('앞뒤 공백을 빼고 빈 값 · 중복은 무시한다', () => {
    expect(addTag(['api'], ' 저장 ')).toEqual(['api', '저장']);
    expect(addTag(['api'], 'api')).toEqual(['api']);
    expect(addTag(['api'], '  ')).toEqual(['api']);
  });
});
