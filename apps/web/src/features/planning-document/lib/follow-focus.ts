import { selectScreenDescriptions } from '@polaris/doc-model';
import type * as Y from 'yjs';
import { type CanvasFocus, CanvasFocusKind } from '@/editors/design-canvas';

/**
 * 화면 설계로 따라온 항목(TR-2) → 캔버스 할 일: 설명 핀이면 그 핀을 강조, 화면 · 요소면 그 노드를 고른다.
 * 핀은 번호를 매기는 프레임(없으면 붙은 노드)에 맞춘다
 */
export function followFocus(doc: Y.Doc, itemId: string): CanvasFocus {
  const description = selectScreenDescriptions(doc).find(
    (candidate) => candidate.id === itemId,
  );
  return description
    ? {
        kind: CanvasFocusKind.Pin,
        frameId: description.frame ?? description.target,
        descriptionId: description.id,
      }
    : { kind: CanvasFocusKind.Screen, frameId: itemId };
}
