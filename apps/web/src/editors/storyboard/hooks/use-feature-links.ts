import { linkFeatureSpec, unlinkFeatureSpec } from '@polaris/doc-model';
import { useCallback } from 'react';
import type * as Y from 'yjs';
import { asUndoStep, type UndoOrigin } from '@/shared/undo';

/** 화면 ↔ 기능 명세 참조(`feature_use`)를 달거나 뗀다(SB-6 · W08 결정 6). 한 번에 하나씩 ⌘Z 대상 */
export function useFeatureLinks(doc: Y.Doc, undoOrigin: UndoOrigin) {
  const linkFeature = useCallback(
    (frameId: string, featureId: string) =>
      asUndoStep(undoOrigin, () =>
        linkFeatureSpec(doc, featureId, frameId, undoOrigin),
      ),
    [doc, undoOrigin],
  );
  const unlinkFeature = useCallback(
    (frameId: string, featureId: string) =>
      asUndoStep(undoOrigin, () =>
        unlinkFeatureSpec(doc, featureId, frameId, undoOrigin),
      ),
    [doc, undoOrigin],
  );
  return { linkFeature, unlinkFeature };
}
