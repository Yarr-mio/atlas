import { onLocalLinkChange } from '@polaris/doc-model';
import { useEffect } from 'react';
import type * as Y from 'yjs';
import { markLinksUnsaved } from '@/editors/links/lib/unsaved-links';

/** 이 문서 화면에서 연결을 바꾸면 그 문서가 저장 · 투영될 때까지 들어온 연결 수를 "모름"으로 둔다(POL-13) */
export function useTrackUnsavedLinks(doc: Y.Doc, documentId: string): void {
  useEffect(
    () => onLocalLinkChange(doc, () => markLinksUnsaved(documentId)),
    [doc, documentId],
  );
}
