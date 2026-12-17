import { useEffect, useRef } from 'react';

/** 연결 따라가기로 고른 행을 화면 가운데로 스크롤한다(TR-2) */
export function useRevealRow(revealed: boolean) {
  const rowRef = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    if (revealed) {
      rowRef.current?.scrollIntoView({ block: 'center' });
    }
  }, [revealed]);
  return rowRef;
}
