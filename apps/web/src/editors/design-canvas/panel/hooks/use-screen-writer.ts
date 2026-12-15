import {
  type FlowStepDesignPatch,
  type ScreenClick,
  type ScreenNodePatch,
  setScreenClickAction,
  setScreenNodeRect,
  setStartScreen,
  updateScreenNode,
} from '@polaris/doc-model';
import { ScreenNodeDesign } from '@polaris/schema';
import { useMemo } from 'react';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';

export interface ScreenSize {
  width?: number;
  height?: number;
}

const definedValues = (patch: object) =>
  Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== null),
  );

/**
 * 노드 하나에 doc-model 명령으로 쓴다(즉시 반영 · ⌘Z 대상). 모양에 맞지 않는 값(음수 크기 · 크기 0 글자 등)은
 * 쓰지 않는다
 */
export function useScreenWriter(id: string) {
  const { doc, undoOrigin } = useScreenPanel();
  return useMemo(
    () => ({
      patch: (patch: ScreenNodePatch) =>
        updateScreenNode(doc, id, patch, undoOrigin),
      design: (patch: FlowStepDesignPatch) => {
        if (
          ScreenNodeDesign.partial().safeParse(definedValues(patch)).success
        ) {
          updateScreenNode(doc, id, patch, undoOrigin);
        }
      },
      size: (size: ScreenSize) => {
        if (Object.values(size).every((value) => value >= 0)) {
          setScreenNodeRect(doc, id, size, undoOrigin);
        }
      },
      click: (click: ScreenClick) =>
        setScreenClickAction(doc, id, click, undoOrigin),
      start: (on: boolean) => setStartScreen(doc, on ? id : null, undoOrigin),
    }),
    [doc, id, undoOrigin],
  );
}
