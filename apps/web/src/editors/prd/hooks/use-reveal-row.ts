import { useEffect, useRef } from 'react';
import type { FollowRequest } from '@/editors/links';

/** 연결 따라가기로 고른 행을 화면 가운데로 스크롤한다(TR-2). 같은 행이라도 요청이 새로 오면 다시 스크롤한다 */
export function useRevealRow(reveal: FollowRequest | undefined) {
  const rowRef = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    if (reveal) {
      rowRef.current?.scrollIntoView({ block: 'center' });
    }
  }, [reveal]);
  return rowRef;
}
