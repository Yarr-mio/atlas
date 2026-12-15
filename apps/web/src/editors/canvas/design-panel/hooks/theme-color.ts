import { useMemo } from 'react';

// 리뷰(2026-12-17): 이 파일 안에서만 쓰여 export를 뺐다
/** 테마 토큰 → #rrggbb. 색 고르기 칸의 "기본" 자리 색(브라우저가 색 이름을 정규화한다) */
function themeHex(token: string): string {
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(token)
    .trim();
  const context = document.createElement('canvas').getContext('2d');
  if (!context) {
    return value;
  }
  context.fillStyle = value;
  return context.fillStyle;
}

export function useThemeHex(token: string): string {
  return useMemo(() => themeHex(token), [token]);
}
