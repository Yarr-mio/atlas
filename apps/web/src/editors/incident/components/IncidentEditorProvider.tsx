import { ASSET_IMAGE_MIME_TYPES } from '@polaris/schema';
import { type ReactNode, useEffect, useMemo } from 'react';
import type * as Y from 'yjs';
import { routeEditorWrites } from '@/editors/blocks';
import {
  IncidentEditorContext,
  type IncidentMember,
} from '@/editors/incident/hooks/incident-editor-context';
import { useImageInsert } from '@/editors/prd';
import type { AssetTarget } from '@/shared/asset-upload';
import type { UndoOrigin } from '@/shared/undo';
import { FilePicker } from '@/ui';

const IMAGE_ACCEPT = ASSET_IMAGE_MIME_TYPES.join(',');

export interface IncidentEditorProviderProps {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  /** 이미지를 올리고 받을 프로젝트 */
  assets: AssetTarget;
  members: readonly IncidentMember[];
  children: ReactNode;
}

/** 장애 리포트 절 편집기들이 함께 쓰는 실행 취소, 이미지, 팀원 */
export function IncidentEditorProvider({
  doc,
  undoOrigin,
  assets,
  members,
  children,
}: IncidentEditorProviderProps) {
  const { tools, fileInputRef, onPicked, message, clearMessage } =
    useImageInsert(assets);
  const value = useMemo(() => ({ tools, members }), [tools, members]);
  useEffect(() => routeEditorWrites(doc, undoOrigin), [doc, undoOrigin]);
  return (
    <IncidentEditorContext value={value}>
      {children}
      <FilePicker
        inputRef={fileInputRef}
        label="이미지 파일"
        accept={IMAGE_ACCEPT}
        onPicked={onPicked}
        message={message}
        onDismiss={clearMessage}
      />
    </IncidentEditorContext>
  );
}
