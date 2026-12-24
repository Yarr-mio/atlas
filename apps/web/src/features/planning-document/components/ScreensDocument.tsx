import { PlanningKind } from '@polaris/schema';
import { useParams } from '@tanstack/react-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type CanvasFocus,
  DesignCanvasEditor,
  type DesignCanvasEditorProps,
  PolicySourceProvider,
} from '@/editors/design-canvas';
import type { FollowRequest } from '@/editors/links';
import { DevLinksProvider } from '@/editors/links/panel';
import { StoryboardDocument } from '@/features/planning-document/components/StoryboardDocument';
import { useScreensView } from '@/features/planning-document/hooks/use-screens-view';
import { useSpecRequest } from '@/features/planning-document/hooks/use-spec-request';
import { followFocus } from '@/features/planning-document/lib/follow-focus';
import type { PlanningEditorProps } from '@/features/planning-document/lib/planning-editors';
import { ScreensView } from '@/features/planning-document/lib/screens-view';
import { usePlanningDocument } from '@/features/project';
import { useCollabReader } from '@/shared/collab';

/** 정책 정의표를 접속자로 알리지 않는 연결로 열어 둔다(공통 정책 원본, SP-6 · SP-9) */
function CanvasWithPolicy({
  policyId,
  ...props
}: DesignCanvasEditorProps & { policyId: string }) {
  const { doc, synced } = useCollabReader(policyId);
  const source = useMemo(
    () => ({ documentId: policyId, doc, synced }),
    [policyId, doc, synced],
  );
  return (
    <PolicySourceProvider value={source}>
      <DesignCanvasEditor {...props} />
    </PolicySourceProvider>
  );
}

/** 디자인 캔버스: 같은 프로젝트 정책 정의표를 함께 연다 */
function ScreensCanvas({
  ws,
  projectKey,
  ...props
}: DesignCanvasEditorProps & { ws: string; projectKey: string }) {
  const { documentId } = usePlanningDocument(
    ws,
    projectKey,
    PlanningKind.enum.policy,
  );
  return documentId ? (
    <CanvasWithPolicy policyId={documentId} {...props} />
  ) : (
    <DesignCanvasEditor {...props} />
  );
}

/**
 * 화면 설계 본문: 고른 보기(C-3). 스토리보드 카드에서 캔버스로 넘어가면(SB-4 · 5 · 9) 할 일을 들고 탭을 바꾸고,
 * 캔버스가 한 번 한 뒤 지운다. 주소 `?spec=`(흐름 단계에서 열기, SP-11)도 같은 할 일(연결 명세 펼치기)로 넘기고,
 * 연결 따라가기(`?anchor=`, TR-2)는 캔버스에서 그 화면 · 요소 · 핀을 고른다. 두 보기가 개발 담당 · 개발 문서를 함께 쓴다. 이미지를 올릴 프로젝트는 주소에서 읽는다
 */
export function ScreensDocument({
  doc,
  undoOrigin,
  follow,
}: PlanningEditorProps) {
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
  const [followed, setFollowed] = useState<FollowRequest>();
  if (follow && follow !== followed) {
    setFollowed(follow);
    setFocus(followFocus(doc, follow.itemId));
  }
  useEffect(() => {
    if (follow) {
      choose(ScreensView.Canvas, { replace: true });
    }
  }, [follow, choose]);
  const { clear: clearSpec } = spec;
  const clearFocus = useCallback(() => {
    setFocus(undefined);
    clearSpec();
  }, [clearSpec]);
  const requested = focus ?? spec.focus;
  return (
    <DevLinksProvider doc={doc}>
      {view === ScreensView.Canvas ? (
        <ScreensCanvas
          ws={ws}
          projectKey={projectKey}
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
      )}
    </DevLinksProvider>
  );
}
