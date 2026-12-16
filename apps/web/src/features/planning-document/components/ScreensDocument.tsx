import { useParams, useSearch } from '@tanstack/react-router';
import { useMemo } from 'react';
import { DesignCanvasEditor } from '@/editors/design-canvas';
import { EditorPending } from '@/features/planning-document/components/EditorPending';
import { useScreensView } from '@/features/planning-document/hooks/use-screens-view';
import type { PlanningEditorProps } from '@/features/planning-document/lib/planning-editors';
import { ScreensView } from '@/features/planning-document/lib/screens-view';

/**
 * 화면 설계 본문: 고른 보기(C-3). 스토리보드는 W07-04까지 준비 중 자리. 이미지를 올릴 프로젝트와
 * 연결 명세를 펼칠 노드(`?spec=`, SP-11)는 주소에서 읽는다
 */
export function ScreensDocument({ doc, undoOrigin }: PlanningEditorProps) {
  const { view } = useScreensView();
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  const { spec = null } = useSearch({ strict: false });
  const assets = useMemo(() => ({ ws, projectKey }), [ws, projectKey]);
  return view === ScreensView.Canvas ? (
    <DesignCanvasEditor
      doc={doc}
      undoOrigin={undoOrigin}
      assets={assets}
      specFocus={spec}
    />
  ) : (
    <EditorPending />
  );
}
