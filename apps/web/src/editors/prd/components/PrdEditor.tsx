import { selectPrdSections } from '@polaris/doc-model';
import { ASSET_IMAGE_MIME_TYPES } from '@polaris/schema';
import { useEffect } from 'react';
import type * as Y from 'yjs';
import { routeEditorWrites } from '@/editors/blocks';
import { PrdInfoTable } from '@/editors/prd/components/PrdInfoTable';
import { PrdSectionList } from '@/editors/prd/components/PrdSectionList';
import { PrdToc } from '@/editors/prd/components/PrdToc';
import { RequirementLinksPanel } from '@/editors/prd/components/RequirementLinksPanel';
import { useImageInsert } from '@/editors/prd/hooks/use-image-insert';
import { useRequirementSelection } from '@/editors/prd/hooks/use-requirement-selection';
import type { AssetTarget } from '@/shared/asset-upload';
import { useDocSelector } from '@/shared/collab';
import { DocumentSheet } from '@/shared/document-sheet';
import type { UndoOrigin } from '@/shared/undo';
import { Toast } from '@/ui';
import 'prosemirror-tables/style/tables.css';
import '@/editors/prd/components/prd-editor.css';

const IMAGE_ACCEPT = ASSET_IMAGE_MIME_TYPES.join(',');

export interface PrdEditorProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 이미지를 올리고 받을 프로젝트 */
  assets: AssetTarget;
}

/** PRD 한 장(PRD-1): 제목 → 문서 정보 표 → 목차 → 14개 절. 서버가 처음 불러올 때 채운 틀을 그린다 */
export function PrdEditor({ doc, undoOrigin, assets }: PrdEditorProps) {
  const sections = useDocSelector(doc, selectPrdSections);
  const { tools, fileInputRef, onPicked, message, clearMessage } =
    useImageInsert(assets);
  const requirement = useRequirementSelection(doc);

  useEffect(() => routeEditorWrites(doc, undoOrigin), [doc, undoOrigin]);

  if (sections.length === 0) {
    return null;
  }
  return (
    <>
      <DocumentSheet>
        <header className="flex flex-col items-center gap-1">
          <p className="text-title font-bold">PRD</p>
          <p className="text-body-sm text-text-accent">제품 요구사항 명세서</p>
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
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        aria-label="이미지 파일"
        className="hidden"
        onChange={(event) => {
          onPicked(Array.from(event.target.files ?? []));
          event.target.value = '';
        }}
      />
      {requirement.selectedId && (
        <RequirementLinksPanel
          doc={doc}
          rowId={requirement.selectedId}
          onClose={requirement.clear}
        />
      )}
      {message && (
        <div className="fixed bottom-6 left-1/2 z-20 -translate-x-1/2">
          <Toast tone="danger" onDismiss={clearMessage}>
            {message}
          </Toast>
        </div>
      )}
    </>
  );
}
