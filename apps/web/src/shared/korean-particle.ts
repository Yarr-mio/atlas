/** 한글 음절 범위(가 ~ 힣)와 한 초성 · 중성 묶음 안의 종성 개수 */
const HANGUL_FIRST = 0xac00;
const HANGUL_LAST = 0xd7a3;
const FINAL_CONSONANTS = 28;

const RIEUL_FINAL = 8;

const OBJECT_AFTER_CONSONANT = '을';
const OBJECT_AFTER_VOWEL = '를';

/** 낱말의 끝 글자가 받침 있는 한글 음절인지. 한글이 아니면 false */
export function hasFinalConsonant(word: string): boolean {
  const trimmed = word.trimEnd();
  const code = trimmed.codePointAt(trimmed.length - 1);
  if (code === undefined || code < HANGUL_FIRST || code > HANGUL_LAST) {
    return false;
  }
  return (code - HANGUL_FIRST) % FINAL_CONSONANTS !== 0;
}

/** 목적격 조사를 붙인다: 받침이면 `을`, 아니면 `를`("기능 요구사항을" · "개요를") */
export function withObjectParticle(word: string): string {
  return `${word}${hasFinalConsonant(word) ? OBJECT_AFTER_CONSONANT : OBJECT_AFTER_VOWEL}`;
}

const DIRECTION_AFTER_CONSONANT = '으로';
const DIRECTION_AFTER_VOWEL = '로';

/** 방향 조사를 붙인다: ㄹ 아닌 받침이면 `으로`, 아니면 `로`("저장함으로" · "상세로" · "메일로") */
export function withDirectionParticle(word: string): string {
  const trimmed = word.trimEnd();
  const code = trimmed.codePointAt(trimmed.length - 1) ?? 0;
  const rieul = (code - HANGUL_FIRST) % FINAL_CONSONANTS === RIEUL_FINAL;
  return `${word}${hasFinalConsonant(word) && !rieul ? DIRECTION_AFTER_CONSONANT : DIRECTION_AFTER_VOWEL}`;
}
