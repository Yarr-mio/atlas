import { DesignCanvasEditor } from '@/editors/design-canvas';
import { EditorPending } from '@/features/planning-document/components/EditorPending';
import { useScreensView } from '@/features/planning-document/hooks/use-screens-view';
import type { PlanningEditorProps } from '@/features/planning-document/lib/planning-editors';
import { ScreensView } from '@/features/planning-document/lib/screens-view';

/** 화면 설계 본문: 고른 보기(C-3). 스토리보드는 W07-04까지 준비 중 자리 */
export function ScreensDocument({ doc, undoOrigin }: PlanningEditorProps) {
  const { view } = useScreensView();
  return view === ScreensView.Canvas ? (
    <DesignCanvasEditor doc={doc} undoOrigin={undoOrigin} />
  ) : (
    <EditorPending />
  );
}
