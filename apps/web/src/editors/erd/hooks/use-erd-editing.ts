import { useCallback, useMemo, useRef, useState } from 'react';
import type * as Y from 'yjs';
import {
  type LinkHints,
  useFocusedSelection,
  useLinkPicking,
} from '@/editors/canvas';
import type {
  EditTarget,
  ErdEditorValue,
} from '@/editors/erd/hooks/erd-editor-context';
import { useNewTable } from '@/editors/erd/hooks/use-new-table';
import { createErdModelSelector } from '@/editors/erd/lib/erd-model';
import { useErdRelations } from '@/editors/erd/relations/hooks/use-erd-relations';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

const LINK_HINTS: LinkHints = {
  pickStart: '시작할 컬럼을 고르세요 · Esc로 취소',
  pickEnd: '이을 컬럼을 고르세요 · Esc로 취소',
  refused: '이미 이은 컬럼입니다. 다른 컬럼을 고르세요',
};

export interface ErdEditingInput {
  doc: Y.Doc;
  undoOrigin: UndoOrigin;
  focusItemId: string | null;
}

/** ERD 편집 상태: 화면 모델 · 고르기 · 바로 고치기 · 새 테이블 · 관계선 */
export function useErdEditing({
  doc,
  undoOrigin,
  focusItemId,
}: ErdEditingInput) {
  const [selectModel] = useState(createErdModelSelector);
  const model = useDocSelector(doc, selectModel);
  const [editing, edit] = useState<EditTarget | null>(null);
  const focusTableId =
    focusItemId === null
      ? null
      : (model.tableOf.get(focusItemId) ?? focusItemId);
  const selection = useFocusedSelection(focusTableId, focusItemId);
  const select = selection.setSelectedId;
  const base = { doc, undoOrigin, model, select };
  const newTable = useNewTable({ ...base, edit });
  const relations = useErdRelations(base);
  const { linking, toggle } = useLinkPicking({
    connect: relations.connect,
    targets: model.tableOf,
    hints: LINK_HINTS,
  });
  const context = useMemo<ErdEditorValue>(
    () => ({
      doc,
      undoOrigin,
      model,
      editing,
      edit,
      linking,
      focusColumnId: focusItemId,
    }),
    [doc, undoOrigin, model, editing, linking, focusItemId],
  );
  const importRef = useRef<HTMLInputElement>(null);
  const chooseImport = useCallback(() => importRef.current?.click(), []);
  return {
    context,
    selection,
    focusTableId,
    ...newTable,
    canvas: relations.canvas,
    toggleLinking: toggle,
    importRef,
    chooseImport,
  };
}
