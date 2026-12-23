import { selectPrdSections } from '@polaris/doc-model';
import { ASSET_IMAGE_MIME_TYPES } from '@polaris/schema';
import { useEffect } from 'react';
import type * as Y from 'yjs';
import { routeEditorWrites, useBlockComments } from '@/editors/blocks';
import type { FollowRequest } from '@/editors/links';
import { DevLinksProvider } from '@/editors/links/panel';
import { PrdInfoTable } from '@/editors/prd/components/PrdInfoTable';
import { PrdSectionList } from '@/editors/prd/components/PrdSectionList';
import { PrdToc } from '@/editors/prd/components/PrdToc';
import { RequirementLinksPanel } from '@/editors/prd/components/RequirementLinksPanel';
import { useImageInsert } from '@/editors/prd/hooks/use-image-insert';
import { PRD_SUBTITLE, PRD_TITLE } from '@/editors/prd/lib/prd-title';
import { useRequirementSelection } from '@/editors/prd/hooks/use-requirement-selection';
import type { AssetTarget } from '@/shared/asset-upload';
import { useDocSelector } from '@/shared/collab';
import { DocumentSheet } from '@/shared/document-sheet';
import type { UndoOrigin } from '@/shared/undo';
import { FilePicker } from '@/ui';
import 'prosemirror-tables/style/tables.css';
import '@/editors/prd/components/prd-editor.css';

const IMAGE_ACCEPT = ASSET_IMAGE_MIME_TYPES.join(',');

export interface PrdEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 이미지를 올리고 받을 프로젝트 */
  assets: AssetTarget;
  /** 연결 따라가기 · FR 주소로 고를 요구사항(TR-2 · C-6) */
  follow?: FollowRequest;
}

/** PRD 한 장(PRD-1): 제목 → 문서 정보 표 → 목차 → 14개 절. 서버가 처음 불러올 때 채운 틀을 그린다 */
export function PrdEditor({ doc, undoOrigin, assets, follow }: PrdEditorProps) {
  const sections = useDocSelector(doc, selectPrdSections);
  const { tools, fileInputRef, onPicked, message, clearMessage } =
    useImageInsert(assets);
  const requirement = useRequirementSelection(doc, follow);
  const comments = useBlockComments();

  useEffect(() => routeEditorWrites(doc, undoOrigin), [doc, undoOrigin]);

  if (sections.length === 0) {
    return null;
  }
  return (
    <DevLinksProvider doc={doc}>
      <DocumentSheet
        overlay={
          (comments?.focus ?? comments?.focusRow) && (
            <div
              aria-hidden
              data-testid="comment-focus-dim"
              className="absolute inset-0 z-comment-dim bg-surface/70"
              onClick={comments.close}
            />
          )
        }
      >
        <header className="flex flex-col items-center gap-1">
          <p className="text-title font-bold">{PRD_TITLE}</p>
          <p className="text-body-sm text-text-accent">{PRD_SUBTITLE}</p>
        </header>
        <PrdInfoTable doc={doc} undoOrigin={undoOrigin} />
        <hr className="border-border-subtle" />
        <PrdToc sections={sections} />
        <PrdSectionList
          doc={doc}
          undoOrigin={undoOrigin}
          sections={sections}
          tools={tools}
          requirement={requirement}
        />
      </DocumentSheet>
      <FilePicker
        inputRef={fileInputRef}
        label="이미지 파일"
        accept={IMAGE_ACCEPT}
        onPicked={onPicked}
        message={message}
        onDismiss={clearMessage}
      />
      {requirement.selectedId && (
        <RequirementLinksPanel
          doc={doc}
          undoOrigin={undoOrigin}
          rowId={requirement.selectedId}
          onClose={requirement.clear}
        />
      )}
    </DevLinksProvider>
  );
}
