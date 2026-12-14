import { useCallback, useRef } from 'react';

/** 숨은 CSV 파일 칸과 그 칸을 여는 함수(도구 모음 · 빈 문서 카드의 `CSV 가져오기`) */
export function useCsvChooser() {
  const inputRef = useRef<HTMLInputElement>(null);
  const choose = useCallback(() => inputRef.current?.click(), []);
  return { inputRef, choose };
}
