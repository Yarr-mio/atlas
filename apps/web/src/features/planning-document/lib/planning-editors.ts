import type { ComponentType } from 'react';
import type * as Y from 'yjs';
import { FlowEditor } from '@/editors/flow';
import { IaEditor } from '@/editors/ia';
import { PolicyEditor } from '@/editors/policy';
import type { PlanningKind } from '@/features/app-shell';
import { PrdDocument } from '@/features/planning-document/components/PrdDocument';
import { ScreensDocument } from '@/features/planning-document/components/ScreensDocument';
import type { UndoOrigin } from '@/shared/undo';

/**
 * 종류별 편집기가 받는 것. 쓰기는 doc-model 명령에 undoOrigin을 넘겨야 ⌘Z로 되돌아간다.
 * 오른쪽 패널은 @/shared/right-panel의 RightPanel을 그려서 연다
 */
export interface PlanningEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
}

/** 종류별 편집기 자리. 편집기 웨이브(PRD W04-03 · 정책 W04-04 …)가 한 줄씩 채운다 */
export const PLANNING_EDITORS: Partial<
  Record<PlanningKind, ComponentType<PlanningEditorProps>>
> = {
  prd: PrdDocument,
  ia: IaEditor,
  policy: PolicyEditor,
  flow: FlowEditor,
  screens: ScreensDocument,
};
