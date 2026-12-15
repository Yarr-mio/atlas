import {
  type FlowStepDesignPatch,
  setFlowStepDesign,
} from '@polaris/doc-model';
import { FlowStepDesign } from '@polaris/schema';
import { useCallback } from 'react';
import { useFlowEditor } from '@/editors/flow/hooks/flow-editor-context';

/** 디자인 속성 쓰기(⌘Z 대상). 모양에 맞지 않는 값(예: 크기 0)은 쓰지 않는다 */
export function useDesignWriter(stepId: string) {
  const { doc, undoOrigin } = useFlowEditor();
  return useCallback(
    (patch: FlowStepDesignPatch) => {
      const values = Object.fromEntries(
        Object.entries(patch).filter(([, value]) => value !== null),
      );
      if (FlowStepDesign.partial().safeParse(values).success) {
        setFlowStepDesign(doc, stepId, patch, undoOrigin);
      }
    },
    [doc, undoOrigin, stepId],
  );
}
