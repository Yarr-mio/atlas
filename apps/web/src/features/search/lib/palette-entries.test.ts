import type { SearchResult } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import {
  hasSearchHits,
  idleSections,
  OTHERS_PREVIEW,
  resultSections,
} from '@/features/search/lib/palette-entries';

const DOC = '00000000-0000-4000-8000-000000000001';
const ITEM = '00000000-0000-4000-8000-000000000002';
const atlas = { key: 'ATLAS', name: 'Atlas' };
const mio = { key: 'MIO', name: 'Mio' };

function item(project: typeof atlas, itemKey: string) {
  return {
    type: 'item' as const,
    project,
    documentId: DOC,
    documentKind: 'prd' as const,
    itemKey,
    anchorKind: 'requirement' as const,
    label: '채팅 재연결',
    code: 'FR-03',
  };
}

describe('⌘K 팔레트 묶음 (B02 · B03)', () => {
  it('입력 전에는 최근 연 문서와 명령을 보인다', () => {
    const sections = idleSections('polaris', [
      { ws: 'polaris', projectKey: 'ATLAS', kind: 'policy' },
    ]);
    expect(sections.map((s) => s.label)).toEqual(['최근 연 문서', '명령']);
    expect(sections[0]?.entries[0]).toMatchObject({
      title: '정책 정의표',
      meta: 'ATLAS',
      link: { params: { ws: 'polaris', projectKey: 'ATLAS', kind: 'policy' } },
    });
  });

  it('지금 프로젝트 묶음을 먼저, 다른 프로젝트는 처음 몇 개만 보이고 항목은 그 항목 주소로 간다', () => {
    const others = [
      '00000000-0000-4000-8000-000000000003',
      '00000000-0000-4000-8000-000000000004',
      '00000000-0000-4000-8000-000000000005',
    ].map((itemKey) => item(mio, itemKey));
    const result: SearchResult = { current: [item(atlas, ITEM)], others };
    const sections = resultSections('polaris', 'ATLAS', '재연결', result);
    expect(sections.map((s) => s.label)).toEqual([
      'ATLAS · 지금 프로젝트',
      '다른 프로젝트',
    ]);
    expect(sections[0]?.entries[0]).toMatchObject({
      title: 'PRD · FR-03 채팅 재연결',
      meta: 'PRD 요구사항',
      kind: '기획 항목',
      link: {
        to: '/w/$ws/p/$projectKey/planning/$kind',
        params: { ws: 'polaris', projectKey: 'ATLAS', kind: 'prd' },
        search: { anchor: ITEM },
      },
    });
    expect(sections[1]?.entries).toHaveLength(OTHERS_PREVIEW);
    expect(sections[1]?.more).toHaveLength(others.length - OTHERS_PREVIEW);
    expect(sections[1]?.entries[0]?.kind).toBe('MIO · 기획 항목');
  });

  it('이름이 맞는 명령은 결과 뒤에 남고, 검색 결과가 없으면 결과 없음이다', () => {
    const empty: SearchResult = { current: [], others: [] };
    expect(hasSearchHits(empty)).toBe(false);
    expect(
      resultSections('polaris', 'ATLAS', '프로젝트', empty).map((s) => s.label),
    ).toEqual(['명령']);
  });
});
