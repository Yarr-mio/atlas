import { type ComponentType, lazy } from 'react';
import type * as Y from 'yjs';
import type { FollowRequest } from '@/editors/links';
import type { PlanningKind } from '@/features/app-shell';
import type { UndoOrigin } from '@/shared/undo';

/**
 * 종류별 편집기가 받는 것. 쓰기는 doc-model 명령에 undoOrigin을 넘겨야 ⌘Z로 되돌아간다.
 * 오른쪽 패널은 @/shared/right-panel의 RightPanel을 그려서 연다
 */
export interface PlanningEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 연결 따라가기 · 항목 주소로 고를 항목(TR-2 · C-6) */
  follow?: FollowRequest;
}

type PlanningEditor = ComponentType<PlanningEditorProps>;

interface LazyPlanningEditor {
  Editor: PlanningEditor;
  /** 문서 내용을 받는 동안 미리 받아 둔다(C+10) */
  preload: () => void;
}

/** 편집기 모듈을 처음 그릴 때 받는다(W04 브리핑 결정 10) */
const lazyEditor = <M>(
  load: () => Promise<M>,
  pick: (module: M) => PlanningEditor,
): LazyPlanningEditor => ({
  Editor: lazy(async () => ({ default: pick(await load()) })),
  preload: () => void load().catch(() => undefined),
});

/** 종류별 편집기 자리. 종류마다 따로 받는다. 편집기 웨이브(PRD W04-03 · 정책 W04-04 …)가 한 줄씩 채운다 */
export const PLANNING_EDITORS: Partial<
  Record<PlanningKind, LazyPlanningEditor>
> = {
  prd: lazyEditor(
    () => import('@/features/planning-document/components/PrdDocument'),
    (module) => module.PrdDocument,
  ),
  ia: lazyEditor(
    () => import('@/features/planning-document/components/IaDocument'),
    (module) => module.IaDocument,
  ),
  policy: lazyEditor(
    () => import('@/editors/policy'),
    (module) => module.PolicyEditor,
  ),
  flow: lazyEditor(
    () => import('@/features/planning-document/components/FlowDocument'),
    (module) => module.FlowDocument,
  ),
  screens: lazyEditor(
    () => import('@/features/planning-document/components/ScreensDocument'),
    (module) => module.ScreensDocument,
  ),
};
