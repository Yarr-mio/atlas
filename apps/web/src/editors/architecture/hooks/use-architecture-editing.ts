import { fixedDocDuplicates, selectArchitecture } from '@polaris/doc-model';
import { useMemo, useState } from 'react';
import type * as Y from 'yjs';
import type {
  ArchitectureEditorValue,
  ArchitectureSource,
} from '@/editors/architecture/hooks/architecture-context';
import { useArrows } from '@/editors/architecture/hooks/use-arrows';
import { useNewNode } from '@/editors/architecture/hooks/use-new-node';
import {
  type LinkHints,
  useFocusedSelection,
  useLinkPicking,
} from '@/editors/canvas';
import { useDocSelector } from '@/shared/collab';

const LINK_HINTS: LinkHints = {
  pickStart: '시작할 노드를 고르세요 · Esc로 취소',
  pickEnd: '이을 노드를 고르세요 · Esc로 취소',
  refused: '이미 이은 노드입니다. 다른 노드를 고르세요',
};

const selectDuplicates = (doc: Y.Doc) =>
  fixedDocDuplicates(doc, 'architecture');

export interface ArchitectureEditingInput extends ArchitectureSource {
  focusItemId: string | null;
}

/** 구성도 편집 상태: 노드 · 화살표 · 고르기 · 이름 고치기 · 새 노드 · 잇기 */
export function useArchitectureEditing({
  doc,
  undoOrigin,
  repos,
  onRepoToggle,
  focusItemId,
}: ArchitectureEditingInput) {
  const view = useDocSelector(doc, selectArchitecture);
  const duplicates = useDocSelector(doc, selectDuplicates);
  const nodes = useMemo(
    () => new Map(view.nodes.map((node) => [node.id, node])),
    [view],
  );
  const [renamingId, rename] = useState<string | null>(null);
  const selection = useFocusedSelection(focusItemId);
  const select = selection.setSelectedId;
  const base = { doc, undoOrigin, select };
  const newNode = useNewNode({ ...base, rename });
  const arrows = useArrows({ ...base, view });
  const { linking, toggle } = useLinkPicking({
    connect: arrows.connect,
    targets: nodes,
    hints: LINK_HINTS,
  });
  const context = useMemo<ArchitectureEditorValue>(
    () => ({
      doc,
      undoOrigin,
      repos,
      onRepoToggle,
      view,
      nodes,
      duplicates,
      renamingId,
      rename,
      linking,
    }),
    [
      doc,
      undoOrigin,
      repos,
      onRepoToggle,
      view,
      nodes,
      duplicates,
      renamingId,
      linking,
    ],
  );
  return {
    context,
    selection,
    ...newNode,
    canvas: arrows.canvas,
    toggleLinking: toggle,
  };
}
