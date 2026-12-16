import { PlanningKind } from '@polaris/schema';
import { useMemo } from 'react';
import type * as Y from 'yjs';
import {
  StoryboardEditor,
  type StoryboardEditorProps,
} from '@/editors/storyboard';
import { selectPrdRequirements } from '@/features/planning-document/lib/prd-requirements';
import { usePlanningDocument } from '@/features/project';
import { useCollabReader, useDocSelector } from '@/shared/collab';

type StoryboardDocumentProps = Omit<StoryboardEditorProps, 'requirements'> & {
  ws: string;
  projectKey: string;
};

type EditorProps = Omit<StoryboardEditorProps, 'requirements'>;

interface PrdStoryboardProps extends EditorProps {
  prdId: string;
  prd: Y.Doc;
  synced: boolean;
}

/**
 * PRD 요구사항을 읽어 스토리보드에 넘긴다. 연결(부모)보다 먼저 문서 변경을 듣도록 자식에서 읽는다
 * (부모 effect가 연결하며 받은 첫 내용을 놓치지 않는다)
 */
function PrdStoryboard({ prdId, prd, synced, ...props }: PrdStoryboardProps) {
  const rows = useDocSelector(prd, selectPrdRequirements);
  const requirements = useMemo(
    () => (synced ? { documentId: prdId, requirements: rows } : null),
    [synced, prdId, rows],
  );
  return <StoryboardEditor {...props} requirements={requirements} />;
}

/** PRD를 읽기만 하는 연결로 연다(접속자로 보이지 않는다) */
function StoryboardWithPrd({
  prdId,
  ...props
}: EditorProps & { prdId: string }) {
  const { doc, synced } = useCollabReader(prdId);
  return <PrdStoryboard prdId={prdId} prd={doc} synced={synced} {...props} />;
}

/** 화면 설계 스토리보드 보기(C-3 기본): 같은 프로젝트 PRD의 요구사항을 함께 읽는다(SB-3 · SB-6) */
export function StoryboardDocument({
  ws,
  projectKey,
  ...props
}: StoryboardDocumentProps) {
  const { documentId } = usePlanningDocument(
    ws,
    projectKey,
    PlanningKind.enum.prd,
  );
  return documentId ? (
    <StoryboardWithPrd prdId={documentId} {...props} />
  ) : (
    <StoryboardEditor {...props} requirements={null} />
  );
}
