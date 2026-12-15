import { describe, expect, it } from 'vitest';
import {
  firstIssueLabel,
  isValidProjectKey,
  normalizeKeyInput,
} from '@/features/project/lib/project-key';

describe('프로젝트 키', () => {
  it('입력을 대문자 영문 · 숫자로 맞춘다', () => {
    expect(normalizeKeyInput('atlas-2 ')).toBe('ATLAS2');
    expect(normalizeKeyInput('웹web')).toBe('WEB');
  });

  it('대문자로 시작하는 2~10자만 키로 쓴다', () => {
    expect(isValidProjectKey('ATLAS')).toBe(true);
    expect(isValidProjectKey('A1')).toBe(true);
    expect(isValidProjectKey('A')).toBe(false);
    expect(isValidProjectKey('1ATLAS')).toBe(false);
    expect(isValidProjectKey('ABCDEFGHIJK')).toBe(false);
  });

  it('첫 이슈 번호를 보여 준다', () => {
    expect(firstIssueLabel('ATLAS')).toBe('ATLAS-1');
    expect(firstIssueLabel('')).toBe('KEY-1');
  });
});
