import { DEV_DOC_TAG_MAX, DEV_DOC_TAGS_MAX } from '@polaris/schema';
import { describe, expect, it } from 'vitest';
import { addTag, tagProblem } from '@/features/dev-docs/properties/lib/tags';

const FULL = Array.from({ length: DEV_DOC_TAGS_MAX }, (_, i) => `t${i}`);

describe('태그 더하기', () => {
  it('앞뒤 공백을 빼고 빈 값 · 중복은 무시한다', () => {
    expect(addTag(['api'], ' 저장 ')).toEqual(['api', '저장']);
    expect(addTag(['api'], 'api')).toEqual(['api']);
    expect(addTag(['api'], '  ')).toEqual(['api']);
  });

  it('공백을 뺀 길이가 상한을 넘으면 이유를 돌려준다', () => {
    const longest = 'a'.repeat(DEV_DOC_TAG_MAX);
    expect(tagProblem([], ` ${longest} `)).toBeNull();
    expect(tagProblem([], `${longest}a`)).toBe('태그는 40자까지입니다');
  });

  it('개수 상한을 넘으면 이유를 돌려주고, 빈 값 · 중복은 문제로 보지 않는다', () => {
    expect(tagProblem(FULL.slice(1), 'new')).toBeNull();
    expect(tagProblem(FULL, 'new')).toBe('태그는 문서당 20개까지입니다');
    expect(tagProblem(FULL, 't0')).toBeNull();
    expect(tagProblem(FULL, ' ')).toBeNull();
  });
});
