import { describe, expect, it } from 'vitest';
import { textLines } from '@/editors/design-canvas/export/lib/text-lines';

/** 글자마다 10px */
const CHAR = 10;
const measure = (text: string) => [...text].length * CHAR;

describe('PNG 내보내기 텍스트 줄 나누기 (CV-33)', () => {
  it('줄바꿈 글자에서 나누고 빈 줄도 남긴다', () => {
    expect(textLines('공고\n\n목록', measure, 100)).toEqual([
      '공고',
      '',
      '목록',
    ]);
  });

  it('영문은 낱말 사이에서 내리고, 넘친 공백은 다음 줄로 넘기지 않는다', () => {
    expect(textLines('save the post', measure, 80)).toEqual([
      'save the',
      'post',
    ]);
  });

  it('한글은 글자 사이에서도 내린다', () => {
    expect(textLines('관심공고저장', measure, 40)).toEqual([
      '관심공고',
      '저장',
    ]);
  });

  it('줄보다 긴 낱말은 글자 단위로 끊는다', () => {
    expect(textLines('abcdefgh', measure, 30)).toEqual(['abc', 'def', 'gh']);
  });
});
