import type { ScreenDescriptionView, ScreenNodeView } from '@polaris/doc-model';
import { createContext, useContext } from 'react';
import type { CanvasFocus } from '@/editors/design-canvas';
import type { RequirementSource } from '@/editors/storyboard/lib/storyboard-types';
import type { AssetTarget } from '@/shared/asset-upload';

/** 카드가 함께 읽는 스토리보드 상태와 동작 */
export interface StoryboardValue {
  /** 레이어 순서 노드(와이어프레임 그리기) */
  readonly nodes: readonly ScreenNodeView[];
  readonly descriptions: readonly ScreenDescriptionView[];
  readonly assets: AssetTarget | undefined;
  /** PRD 요구사항. 아직 읽지 못했으면 null */
  readonly requirements: RequirementSource | null;
  /** 디자인 캔버스로 가서 할 일(SB-4 · 5 · 9) */
  readonly openCanvas: (focus: CanvasFocus) => void;
  readonly link: (frameId: string, requirementId: string) => void;
  readonly unlink: (frameId: string, requirementId: string) => void;
}

export const StoryboardContext = createContext<StoryboardValue | null>(null);

export function useStoryboardContext(): StoryboardValue {
  const value = useContext(StoryboardContext);
  if (!value) {
    throw new Error('StoryboardContext 안에서만 쓴다');
  }
  return value;
}
