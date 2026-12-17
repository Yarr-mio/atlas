import { useState } from 'react';
import type { ScreenParts } from '@/features/planning-document/lib/screen-source';

/** 화면 · 요소 목록과 종류가 같으면 같은 문자열 */
function partsKey({ screens, kinds }: ScreenParts): string {
  return JSON.stringify([screens, [...kinds].sort()]);
}

/**
 * 화면 설계가 바뀌어도(끌기 · 입력) 화면 · 요소 목록이 그대로면 앞 값을 돌려준다. IA · 흐름 편집기 문맥이
 * 새 값이 되어 다시 그려지지 않게 한다
 */
export function useSameScreenParts(parts: ScreenParts): ScreenParts {
  const key = partsKey(parts);
  const [kept, setKept] = useState({ key, parts });
  if (kept.key !== key) {
    setKept({ key, parts });
  }
  return kept.key === key ? kept.parts : parts;
}
