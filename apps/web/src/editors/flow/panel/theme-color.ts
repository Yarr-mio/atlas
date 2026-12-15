import { useMemo } from 'react';

/** 테마 토큰 → #rrggbb. 색 고르기 칸의 "기본" 자리 색(브라우저가 색 이름을 정규화한다) */
export function themeHex(token: string): string {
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
