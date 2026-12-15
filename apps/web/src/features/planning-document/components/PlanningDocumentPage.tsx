import { PlanningKind } from '@polaris/schema';
import { useRef } from 'react';
import type * as Y from 'yjs';
import { DocHeader } from '@/features/planning-document/components/DocHeader';
import { DocumentLayout } from '@/features/planning-document/components/DocumentLayout';
import { EditorPending } from '@/features/planning-document/components/EditorPending';
import { ScreensViewTabs } from '@/features/planning-document/components/ScreensViewTabs';
import { PLANNING_EDITORS } from '@/features/planning-document/lib/planning-editors';
import { useDocUndo } from '@/shared/undo';

export interface PlanningDocumentPageProps {
  kind: PlanningKind;
  doc: Y.Doc;
}

/** 기획 문서 화면 공통 틀: 머리 · 본문(종류별 편집기 자리) · 오른쪽 패널 · ⌘Z */
export function PlanningDocumentPage({ kind, doc }: PlanningDocumentPageProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, pageRef);
  const Editor = PLANNING_EDITORS[kind];
  return (
    <div ref={pageRef} className="flex h-full flex-col">
      <DocHeader kind={kind}>
        {kind === PlanningKind.enum.screens && <ScreensViewTabs />}
      </DocHeader>
      <DocumentLayout>
        {Editor ? (
          <Editor doc={doc} undoOrigin={undoOrigin} />
        ) : (
          <EditorPending />
        )}
      </DocumentLayout>
    </div>
  );
}
