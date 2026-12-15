import { describe, expect, it } from 'vitest';
import {
  hasFinalConsonant,
  withDirectionParticle,
  withObjectParticle,
} from '@/shared/korean-particle';

describe('한글 받침 · 목적격 조사 (W4-D3)', () => {
  it('끝 글자 받침을 판정한다', () => {
    expect(hasFinalConsonant('요구사항')).toBe(true);
    expect(hasFinalConsonant('흐름')).toBe(true);
    expect(hasFinalConsonant('개요')).toBe(false);
    expect(hasFinalConsonant('범위')).toBe(false);
    expect(hasFinalConsonant('각')).toBe(true);
    expect(hasFinalConsonant('힣')).toBe(true);
  });

  it('한글이 아니거나 비었으면 받침 없음으로 본다', () => {
    expect(hasFinalConsonant('KPI')).toBe(false);
    expect(hasFinalConsonant('')).toBe(false);
    expect(hasFinalConsonant('ㄱ')).toBe(false);
  });

  it('끝 공백은 보지 않는다', () => {
    expect(hasFinalConsonant('출시 계획 ')).toBe(true);
  });

  it('받침이면 을, 없으면 를을 붙인다', () => {
    expect(withObjectParticle('기능 요구사항')).toBe('기능 요구사항을');
    expect(withObjectParticle('리스크 및 대응')).toBe('리스크 및 대응을');
    expect(withObjectParticle('사용자 흐름')).toBe('사용자 흐름을');
    expect(withObjectParticle('출시 계획')).toBe('출시 계획을');
    expect(withObjectParticle('개요')).toBe('개요를');
    expect(withObjectParticle('대상 사용자')).toBe('대상 사용자를');
    expect(withObjectParticle('포함 범위')).toBe('포함 범위를');
  });

  it('방향 조사: ㄹ 아닌 받침이면 으로, 아니면 로', () => {
    expect(withDirectionParticle('SCR-020 저장함')).toBe('SCR-020 저장함으로');
    expect(withDirectionParticle('공고 목록')).toBe('공고 목록으로');
    expect(withDirectionParticle('공고 상세')).toBe('공고 상세로');
    expect(withDirectionParticle('메일')).toBe('메일로');
    expect(withDirectionParticle('Home')).toBe('Home로');
  });
});
