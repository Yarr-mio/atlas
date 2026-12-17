import { describe, expect, it } from 'vitest';
import { highlightParts } from '@/features/search/lib/highlight';

describe('일치 글자 나누기 (Command/Item)', () => {
  it('일치한 곳을 모두 굵게 표시할 조각으로 나눈다(대소문자 무시)', () => {
    expect(highlightParts('FR-03 채팅 재연결 · fr 묶음', 'fr')).toEqual([
      { text: 'FR', match: true },
      { text: '-03 채팅 재연결 · ', match: false },
      { text: 'fr', match: true },
      { text: ' 묶음', match: false },
    ]);
  });

  it('검색어가 비었거나 없으면 글 전체가 한 조각이다', () => {
    expect(highlightParts('PRD', '  ')).toEqual([
      { text: 'PRD', match: false },
    ]);
    expect(highlightParts('PRD', '정책')).toEqual([
      { text: 'PRD', match: false },
    ]);
  });
});
