import {
  addAcceptance,
  addFeatureSpec,
  addScreenState,
  connectScreenDescription,
  deleteAcceptance,
  deleteScreenState,
  linkFeatureSpec,
  reconnectScreenDescription,
  type ScreenStateInput,
  setDescriptionRegion,
  unlinkFeatureSpec,
  updateAcceptance,
  updateFeatureSpec,
  updateScreenState,
} from '@polaris/doc-model';
import type {
  AcceptanceFields,
  FeatureSpecFields,
  ImageRegion,
} from '@polaris/schema';
import { useMemo } from 'react';
import { useScreenPanel } from '@/editors/design-canvas/panel/hooks/screen-panel-context';

const EMPTY_CRITERION: AcceptanceFields = {
  condition: '',
  action: '',
  expected: '',
};

/** 연결 명세를 doc-model 명령으로 쓴다(즉시 반영 · ⌘Z 대상) */
export function useSpecWriter() {
  const { doc, undoOrigin } = useScreenPanel();
  return useMemo(
    () => ({
      addState: (owner: string, input: ScreenStateInput) =>
        addScreenState(doc, owner, input, undoOrigin),
      updateState: (id: string, patch: Partial<ScreenStateInput>) =>
        updateScreenState(doc, id, patch, undoOrigin),
      removeState: (id: string) => deleteScreenState(doc, id, undoOrigin),
      addFeature: (target: string) =>
        addFeatureSpec(doc, target, {}, undoOrigin),
      updateFeature: (id: string, patch: Partial<FeatureSpecFields>) =>
        updateFeatureSpec(doc, id, patch, undoOrigin),
      linkFeature: (feature: string, target: string) =>
        linkFeatureSpec(doc, feature, target, undoOrigin),
      unlinkFeature: (feature: string, target: string) =>
        unlinkFeatureSpec(doc, feature, target, undoOrigin),
      addCriterion: (feature: string) =>
        addAcceptance(doc, feature, EMPTY_CRITERION, undoOrigin),
      updateCriterion: (id: string, patch: Partial<AcceptanceFields>) =>
        updateAcceptance(doc, id, patch, undoOrigin),
      removeCriterion: (id: string) => deleteAcceptance(doc, id, undoOrigin),
      connectDescription: (id: string, element: string) =>
        connectScreenDescription(doc, id, element, undoOrigin),
      reconnectDescription: (id: string, element: string) =>
        reconnectScreenDescription(doc, id, element, undoOrigin),
      setRegion: (id: string, region: ImageRegion | null) =>
        setDescriptionRegion(doc, id, region, undoOrigin),
    }),
    [doc, undoOrigin],
  );
}
