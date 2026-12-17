import { PlanningKind } from '@polaris/schema';
import { type ReactNode, useMemo } from 'react';
import type * as Y from 'yjs';
import {
  type RequirementSource,
  StoryboardEditor,
  type StoryboardEditorProps,
  type StoryboardFlow,
} from '@/editors/storyboard';
import { selectPrdRequirements } from '@/features/planning-document/lib/prd-requirements';
import { selectStoryboardFlows } from '@/features/planning-document/lib/storyboard-flows';
import { usePlanningDocument } from '@/features/project';
import { useCollabReader, useDocSelector } from '@/shared/collab';

type EditorProps = Omit<StoryboardEditorProps, 'requirements' | 'flows'>;

type StoryboardDocumentProps = EditorProps & {
  ws: string;
  projectKey: string;
};

type Render<T> = (value: T | null) => ReactNode;

interface ReadValueProps<T> {
  doc: Y.Doc;
  synced: boolean;
  select: (doc: Y.Doc) => T;
  render: Render<T>;
}

/**
 * 읽은 값을 넘긴다(받기 전이면 null). 연결(부모)보다 먼저 문서 변경을 듣도록 자식에서 읽는다
 * (부모 effect가 연결하며 받은 첫 내용을 놓치지 않는다)
 */
function ReadValue<T>({ doc, synced, select, render }: ReadValueProps<T>) {
  const value = useDocSelector(doc, select);
  return render(synced ? value : null);
}

/** 다른 기획 문서를 읽기만 하는 연결로 연다(접속자로 보이지 않는다) */
function ReadDocument<T>({
  documentId,
  select,
  render,
}: {
  documentId: string;
  select: (doc: Y.Doc) => T;
  render: Render<T>;
}) {
  const { doc, synced } = useCollabReader(documentId);
  return (
    <ReadValue doc={doc} synced={synced} select={select} render={render} />
  );
}

/** 문서가 있으면 읽고, 없으면 null로 넘긴다 */
function ReadOptional<T>({
  documentId,
  select,
  render,
}: {
  documentId: string | undefined;
  select: (doc: Y.Doc) => T;
  render: Render<T>;
}) {
  return documentId ? (
    <ReadDocument documentId={documentId} select={select} render={render} />
  ) : (
    render(null)
  );
}

const NO_FLOWS: readonly StoryboardFlow[] = [];

/** PRD 요구사항 · 흐름을 받아 편집기에 넘긴다 */
function Storyboard({
  prdId,
  rows,
  flows,
  ...props
}: EditorProps & {
  prdId: string | undefined;
  rows: RequirementSource['requirements'] | null;
  flows: readonly StoryboardFlow[] | null;
}) {
  const requirements = useMemo(
    () => (prdId && rows ? { documentId: prdId, requirements: rows } : null),
    [prdId, rows],
  );
  return (
    <StoryboardEditor
      {...props}
      requirements={requirements}
      flows={flows ?? NO_FLOWS}
    />
  );
}

/**
 * 화면 설계 스토리보드 보기(C-3 기본): 같은 프로젝트 PRD의 요구사항(SB-3 · SB-6)과 사용자 흐름(기능 필터 ·
 * 흐름을 거친 연결)을 함께 읽는다
 */
export function StoryboardDocument({
  ws,
  projectKey,
  ...props
}: StoryboardDocumentProps) {
  const prd = usePlanningDocument(ws, projectKey, PlanningKind.enum.prd);
  const flow = usePlanningDocument(ws, projectKey, PlanningKind.enum.flow);
  return (
    <ReadOptional
      documentId={prd.documentId}
      select={selectPrdRequirements}
      render={(rows) => (
        <ReadOptional
          documentId={flow.documentId}
          select={selectStoryboardFlows}
          render={(flows) => (
            <Storyboard
              prdId={prd.documentId}
              rows={rows}
              flows={flows}
              {...props}
            />
          )}
        />
      )}
    />
  );
}
