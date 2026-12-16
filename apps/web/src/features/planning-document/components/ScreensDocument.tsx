import { useParams } from '@tanstack/react-router';
import { useCallback, useMemo, useState } from 'react';
import { type CanvasFocus, DesignCanvasEditor } from '@/editors/design-canvas';
import { StoryboardDocument } from '@/features/planning-document/components/StoryboardDocument';
import { useScreensView } from '@/features/planning-document/hooks/use-screens-view';
import { useSpecRequest } from '@/features/planning-document/hooks/use-spec-request';
import type { PlanningEditorProps } from '@/features/planning-document/lib/planning-editors';
import { ScreensView } from '@/features/planning-document/lib/screens-view';

/**
 * 화면 설계 본문: 고른 보기(C-3). 스토리보드 카드에서 캔버스로 넘어가면(SB-4 · 5 · 9) 할 일을 들고 탭을 바꾸고,
 * 캔버스가 한 번 한 뒤 지운다. 주소 `?spec=`(흐름 단계에서 열기, SP-11)도 같은 할 일(연결 명세 펼치기)로 넘긴다.
 * 이미지를 올릴 프로젝트는 주소에서 읽는다
 */
export function ScreensDocument({ doc, undoOrigin }: PlanningEditorProps) {
  const { view, choose } = useScreensView();
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  const assets = useMemo(() => ({ ws, projectKey }), [ws, projectKey]);
  const spec = useSpecRequest();
  const [focus, setFocus] = useState<CanvasFocus>();
  const openCanvas = useCallback(
    (next: CanvasFocus) => {
      setFocus(next);
      choose(ScreensView.Canvas);
    },
    [choose],
  );
  const { clear: clearSpec } = spec;
  const clearFocus = useCallback(() => {
    setFocus(undefined);
    clearSpec();
  }, [clearSpec]);
  const requested = focus ?? spec.focus;
  return view === ScreensView.Canvas ? (
    <DesignCanvasEditor
      doc={doc}
      undoOrigin={undoOrigin}
      assets={assets}
      {...(requested ? { focus: requested } : {})}
      onFocused={clearFocus}
    />
  ) : (
    <StoryboardDocument
      ws={ws}
      projectKey={projectKey}
      doc={doc}
      undoOrigin={undoOrigin}
      assets={assets}
      onOpenCanvas={openCanvas}
    />
  );
}
