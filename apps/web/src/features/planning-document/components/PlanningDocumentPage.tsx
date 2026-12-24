import { PlanningKind } from '@polaris/schema';
import { Suspense, useEffect, useRef } from 'react';
import type * as Y from 'yjs';
import {
  type FollowRequest,
  LinkScopeProvider,
  useTrackUnsavedLinks,
} from '@/editors/links';
import { PLANNING_KIND_LABEL } from '@/features/app-shell';
import { DocumentComments } from '@/features/comments';
import { DeletedItemNotice } from '@/features/planning-document/components/DeletedItemNotice';
import { DocHeader } from '@/features/planning-document/components/DocHeader';
import { DocOwner } from '@/features/planning-document/components/DocOwner';
import { DocumentLayout } from '@/features/planning-document/components/DocumentLayout';
import { DocumentPlaceholder } from '@/features/planning-document/components/DocumentPlaceholder';
import { EditorPending } from '@/features/planning-document/components/EditorPending';
import { ScreensViewTabs } from '@/features/planning-document/components/ScreensViewTabs';
import { useDocumentReady } from '@/features/planning-document/hooks/use-document-ready';
import { useFollowRequest } from '@/features/planning-document/hooks/use-follow-request';
import { useDocumentExport } from '@/features/planning-document/hooks/use-document-export';
import { useVersionListRequest } from '@/features/planning-document/hooks/use-version-list-request';
import { ProposalBanner } from '@/features/proposals';
import { useLinkScopeValue } from '@/features/planning-document/hooks/use-link-scope-value';
import { PLANNING_EDITORS } from '@/features/planning-document/lib/planning-editors';
import { canExport } from '@/features/planning-document/lib/planning-export';
import {
  useVersionDialogs,
  useVersionStatus,
  VersionDialogs,
} from '@/features/versions';
import { type CollabConnection, useUnsavedEdits } from '@/shared/collab';
import {
  CanvasCaptureContext,
  ExportNotice,
  useCanvasCaptureState,
} from '@/shared/export';
import { type UndoOrigin, useDocUndo } from '@/shared/undo';

export interface PlanningDocumentPageProps {
  kind: PlanningKind;
  documentId: string;
  doc: Y.Doc;
  connection: CollabConnection;
}

/** 본문: 종류별 편집기. 문서 내용을 받기 전에는 빈 바탕 · 스켈레톤(C+10) */
function DocumentBody({
  kind,
  doc,
  undoOrigin,
  ready,
  follow,
}: {
  kind: PlanningKind;
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  ready: boolean;
  follow: FollowRequest | undefined;
}) {
  const editor = PLANNING_EDITORS[kind];
  if (!editor) {
    return <EditorPending />;
  }
  return (
    <Suspense fallback={<DocumentPlaceholder kind={kind} />}>
      {ready ? (
        <editor.Editor
          doc={doc}
          undoOrigin={undoOrigin}
          {...(follow ? { follow } : {})}
        />
      ) : (
        <DocumentPlaceholder kind={kind} />
      )}
    </Suspense>
  );
}

/** 종류별 편집기. 문서 내용을 받는 동안 미리 받는다 */
function usePlanningEditor(kind: PlanningKind) {
  const editor = PLANNING_EDITORS[kind];
  useEffect(() => editor?.preload(), [editor]);
  return editor;
}

function DocumentHeaderSection({
  kind,
  documentId,
  version,
  dialogs,
  onExport,
}: {
  kind: PlanningKind;
  documentId: string;
  version: ReturnType<typeof useVersionStatus>;
  dialogs: ReturnType<typeof useVersionDialogs>;
  onExport: ReturnType<typeof useDocumentExport>['start'] | undefined;
}) {
  return (
    <>
      <DocHeader
        kind={kind}
        version={version}
        onNewVersion={dialogs.openTag}
        onOpenVersions={dialogs.openList}
        onExport={onExport}
        owner={<DocOwner documentId={documentId} />}
      >
        {kind === PlanningKind.enum.screens && <ScreensViewTabs />}
      </DocHeader>
      <ProposalBanner documentId={documentId} />
    </>
  );
}

/**
 * 기획 문서 화면 공통 틀: 머리 · 본문(종류별 편집기 자리) · 오른쪽 패널 · ⌘Z · 문서 간 연결 범위.
 * 편집기는 문서 내용을 받은 뒤에 그린다. 그 전에는 빈 문서 안내 대신 빈 바탕 · 스켈레톤(C+10).
 * 주소 `?anchor=`는 내용을 받은 뒤 편집기에 따라가기 요청으로 넘긴다(C-6 · TR-2)
 */
export function PlanningDocumentPage({
  kind,
  documentId,
  doc,
  connection,
}: PlanningDocumentPageProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const undoOrigin = useDocUndo(doc, pageRef);
  const ready = useDocumentReady(connection);
  const follow = useFollowRequest(doc, ready);
  const linkScope = useLinkScopeValue(documentId);
  const editor = usePlanningEditor(kind);
  const version = useVersionStatus(documentId);
  const unsaved = useUnsavedEdits(doc, documentId);
  useTrackUnsavedLinks(doc, documentId);
  const versionDialogs = useVersionDialogs();
  useVersionListRequest(versionDialogs.openList);
  const canvas = useCanvasCaptureState();
  const exporter = useDocumentExport(kind, doc, canvas.capture);
  const onExport =
    ready && editor && !exporter.busy && canExport(kind, canvas.capture)
      ? exporter.start
      : undefined;
  return (
    <LinkScopeProvider value={linkScope}>
      <CanvasCaptureContext value={canvas.register}>
        <div ref={pageRef} className="flex h-full flex-col">
          <DocumentHeaderSection
            kind={kind}
            documentId={documentId}
            version={version}
            dialogs={versionDialogs}
            onExport={onExport}
          />
          <DocumentComments documentId={documentId} doc={doc}>
            <DocumentLayout>
              <DocumentBody
                kind={kind}
                doc={doc}
                undoOrigin={undoOrigin}
                ready={ready}
                follow={follow.request}
              />
            </DocumentLayout>
          </DocumentComments>
          {follow.missing && <DeletedItemNotice onDismiss={follow.dismiss} />}
          <ExportNotice status={exporter} />
          <VersionDialogs
            documentId={documentId}
            documentName={PLANNING_KIND_LABEL[kind]}
            status={version}
            unsaved={unsaved}
            dialogs={versionDialogs}
          />
        </div>
      </CanvasCaptureContext>
    </LinkScopeProvider>
  );
}
