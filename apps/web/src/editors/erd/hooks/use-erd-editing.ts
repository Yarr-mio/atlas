import { useCallback, useMemo, useRef, useState } from 'react';
import type * as Y from 'yjs';
import type {
  EditTarget,
  ErdEditorValue,
} from '@/editors/erd/hooks/erd-editor-context';
import { useErdSelection } from '@/editors/erd/hooks/use-erd-selection';
import { useNewTable } from '@/editors/erd/hooks/use-new-table';
import { createErdModelSelector } from '@/editors/erd/lib/erd-model';
import { useErdRelations } from '@/editors/erd/relations/hooks/use-erd-relations';
import { useRelationLinking } from '@/editors/erd/relations/hooks/use-relation-linking';
import { useDocSelector } from '@/shared/collab';
import type { UndoOrigin } from '@/shared/undo';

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
  const selection = useErdSelection(model, focusItemId);
  const select = selection.setSelectedId;
  const base = { doc, undoOrigin, model, select };
  const newTable = useNewTable({ ...base, edit });
  const relations = useErdRelations(base);
  const { linking, toggle } = useRelationLinking(
    relations.connect,
    model.tableOf,
  );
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
    ...newTable,
    canvas: relations.canvas,
    toggleLinking: toggle,
    importRef,
    chooseImport,
  };
}
