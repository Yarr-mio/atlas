import { markdownHeadingOffset, selectMarkdown } from '@polaris/doc-model';
import { useEffect, useMemo } from 'react';
import type * as Y from 'yjs';

export interface HeadingReveal {
  doc: Y.Doc;
  /** 서버 내용을 다 받았다 */
  loaded: boolean;
  heading: string | undefined;
  onMissing: (() => void) | undefined;
}

/**
 * `[[문서#제목]]`으로 연 제목의 원문 위치. 내용을 다 받은 뒤 한 번 찾고,
 * 이 버전에 없으면 onMissing으로 알린다(D-5: 쓴 버전 먼저, 없으면 다른 버전)
 */
export function useHeadingReveal({
  doc,
  loaded,
  heading,
  onMissing,
}: HeadingReveal): number | null {
  const offset = useMemo(
    () =>
      loaded && heading !== undefined
        ? markdownHeadingOffset(selectMarkdown(doc), heading)
        : null,
    [loaded, heading, doc],
  );
  useEffect(() => {
    if (loaded && heading !== undefined && offset === null) {
      onMissing?.();
    }
  }, [loaded, heading, offset, onMissing]);
  return offset;
}
