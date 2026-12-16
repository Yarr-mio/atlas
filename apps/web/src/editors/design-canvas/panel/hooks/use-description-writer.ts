import {
  addScreenDescription,
  deleteScreenDescription,
  type ScreenDescriptionText,
  updateScreenDescription,
} from '@polaris/doc-model';
import { useMemo } from 'react';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';

/** 디스크립션을 doc-model 명령으로 쓴다(즉시 반영 · ⌘Z 대상) */
export function useDescriptionWriter() {
  const { doc, undoOrigin } = useScreenPanel();
  return useMemo(
    () => ({
      add: (target: string, text: ScreenDescriptionText) =>
        addScreenDescription(doc, target, text, undoOrigin),
      update: (id: string, text: ScreenDescriptionText) =>
        updateScreenDescription(doc, id, text, undoOrigin),
      remove: (id: string) => deleteScreenDescription(doc, id, undoOrigin),
    }),
    [doc, undoOrigin],
  );
}
