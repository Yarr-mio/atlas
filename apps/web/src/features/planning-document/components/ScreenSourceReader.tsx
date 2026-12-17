import { PlanningKind } from '@polaris/schema';
import { useParams } from '@tanstack/react-router';
import { type ReactNode, useMemo } from 'react';
import type * as Y from 'yjs';
import type { ScreenSource } from '@/editors/links';
import { useSameScreenParts } from '@/features/planning-document/hooks/use-same-screen-parts';
import { selectScreenParts } from '@/features/planning-document/lib/screen-source';
import { usePlanningDocument } from '@/features/project';
import { useCollabReader, useDocSelector } from '@/shared/collab';

type RenderScreens = (screens: ScreenSource | null) => ReactNode;

interface ScreenPartsProps {
  documentId: string;
  doc: Y.Doc;
  synced: boolean;
  render: RenderScreens;
}

/** 연결(부모)보다 먼저 문서 변경을 듣도록 자식에서 읽는다(StoryboardDocument와 같다) */
function ScreenParts({ documentId, doc, synced, render }: ScreenPartsProps) {
  const parts = useSameScreenParts(useDocSelector(doc, selectScreenParts));
  const source = useMemo(
    () => (synced ? { documentId, ...parts } : null),
    [synced, documentId, parts],
  );
  return render(source);
}

function ReadScreens({
  documentId,
  render,
}: {
  documentId: string;
  render: RenderScreens;
}) {
  const { doc, synced } = useCollabReader(documentId);
  return (
    <ScreenParts
      documentId={documentId}
      doc={doc}
      synced={synced}
      render={render}
    />
  );
}

/**
 * 같은 프로젝트 화면 설계를 읽기만 하는 연결로 열어 화면 · 요소 목록을 넘긴다(접속자로 보이지 않는다).
 * IA 연결 화면 · 화면에서 가져오기, 흐름 단계의 연결할 화면 · 요소가 쓴다
 */
export function ScreenSourceReader({ render }: { render: RenderScreens }) {
  const { ws = '', projectKey = '' } = useParams({ strict: false });
  const { documentId } = usePlanningDocument(
    ws,
    projectKey,
    PlanningKind.enum.screens,
  );
  return documentId ? (
    <ReadScreens documentId={documentId} render={render} />
  ) : (
    render(null)
  );
}
